/**
 * 常驻 pi 的 RPC 运行时。
 *
 * pi 以 `pi --mode rpc` 长期运行，stdin / stdout 上传输 JSONL 记录。本模块
 * 负责拉起 / 复用 / 回收子进程，并把 pi 的事件翻译成前端统一的
 * `AgentRunEvent`；会话本身落盘到 `--session-dir`，进程被回收或重启后仍可
 * 通过 `sessionPath` / `sessionId` 恢复上下文。
 */
import type { AgentPolicy, AgentRunEvent, AgentThread, AgentToolStep } from '../src/shared/agent'
import { RESIDENT_THREAD_KEY, piArgs } from '../src/shared/agent'
import { JsonLineWriter, readLines } from './lineProtocol'
import { PI_INTERNAL_TOKEN_ENV } from './piAgentDir'

/** 默认单轮超时：15 分钟。测试可用环境变量缩短。 */
const DEFAULT_TIMEOUT_MS = 15 * 60_000

/** 读取本轮超时时间（毫秒），允许通过 `WORKING_PLANE_AGENT_TIMEOUT_MS` 覆盖。 */
function runTimeoutMs(): number {
  const raw = Number(tjs.env?.WORKING_PLANE_AGENT_TIMEOUT_MS)
  return Number.isFinite(raw) && raw > 0 ? raw : DEFAULT_TIMEOUT_MS
}

/** 正在回答的一轮运行。 */
interface CurrentRun {
  runId: string
  text: string
  tools: AgentToolStep[]
  emit: (event: AgentRunEvent) => void
  timer: ReturnType<typeof setTimeout> | null
}

/** 一个存活的 pi 子进程及其 RPC 状态。 */
interface PiSession {
  proc: TjsProcess
  out: JsonLineWriter
  cwd: string
  /** 拉起进程时生效的权限档位与模型，用于判断配置变化后是否需要重启。 */
  policy: AgentPolicy
  model: string | null
  sessionId: string | null
  sessionPath: string | null
  current: CurrentRun | null
  /** 等待 `get_session_stats` 返回后才上报 done 的运行。 */
  pending: { current: CurrentRun; fallback: ReturnType<typeof setTimeout> } | null
}

/** 运行时配置（由 agentService 在初始化或设置变化时注入）。 */
export interface AgentRuntimeConfig {
  sessionsDir: string
  cwd: string
  thread: AgentThread | null
  model: string | null
  policy: AgentPolicy
  gatePath: string | null
  binary: string
  log: (message: string) => void
  /** 会话指针变化时回调（用于持久化到 app.store）。 */
  onThread: (thread: AgentThread | null) => void
}

/** 内部 MCP 注入配置：agentDir 与仅存在于内存的 token。 */
export interface AgentInternalMcp {
  agentDir: string
  token: string
  envName?: string
}

let session: PiSession | null = null
let thread: AgentThread | null = null
let sessionsDir = ''
let defaultCwd = ''
let model: string | null = null
let policy: AgentPolicy = 'confirm'
let gatePath: string | null = null
let binary = 'pi'
let log: (message: string) => void = () => undefined
let onThread: (thread: AgentThread | null) => void = () => undefined
let internalMcp: { agentDir: string; token: string; envName: string } | null = null

/** 注入内部 MCP 配置；token 只保存在内存并进入子进程环境变量。 */
export function setAgentInternalMcp(config: AgentInternalMcp | null): void {
  internalMcp =
    config && config.agentDir && config.token
      ? {
          agentDir: config.agentDir,
          token: config.token,
          envName: config.envName ?? PI_INTERNAL_TOKEN_ENV,
        }
      : null
}

/** 配置常驻 Agent 运行时（应用启动时调用一次）。 */
export function configureAgentRuntime(config: AgentRuntimeConfig): void {
  sessionsDir = config.sessionsDir
  defaultCwd = config.cwd
  thread = config.thread
  model = config.model
  policy = config.policy
  gatePath = config.gatePath
  binary = config.binary
  log = config.log
  onThread = config.onThread
}

/** 更新模型 / 权限档位；若当前进程空闲且配置已变，先结束旧进程，下次按新参数重启。 */
export function applyAgentRuntimeConfig(next: { policy?: AgentPolicy; model?: string | null }): void {
  if (next.policy !== undefined) policy = next.policy
  if (next.model !== undefined) model = next.model && next.model.trim() ? next.model.trim() : null
  if (!session || session.current) return
  if (session.policy !== policy || session.model !== model) {
    killProcess(session)
    session = null
  }
}

/** 当前持久化的会话指针（副本）。 */
export function currentAgentThread(): AgentThread | null {
  return thread ? { ...thread } : null
}

/** 清空会话指针（下一次运行开启全新 pi 会话）。 */
export function clearAgentThread(): void {
  thread = null
  onThread(null)
}

/** 运行时存活状态。 */
export function agentRuntimeInfo(): { running: boolean; active: boolean; sessions: number } {
  return {
    running: session !== null,
    active: session?.current !== null && session?.current !== undefined,
    sessions: session ? 1 : 0,
  }
}

/** 两个目录路径是否指向同一位置（忽略末尾斜杠）。 */
function sameCwd(a: string, b: string): boolean {
  return (a.replace(/\/+$/, '') || '/') === (b.replace(/\/+$/, '') || '/')
}

/** 向子进程写入一条 JSONL 记录。 */
function writeLine(target: PiSession, payload: unknown): void {
  void target.out.write(payload)
}

/** 记录会话指针并通知持久化回调。 */
function recordThread(target: PiSession): void {
  const next: AgentThread = {
    backend: 'pi',
    cwd: target.cwd,
    sessionId: target.sessionId,
    sessionPath: target.sessionPath,
    lastAt: new Date().toISOString(),
  }
  thread = next
  onThread(next)
}

/** 上报一轮正常完成：先落会话指针，再发出 done 事件。 */
function emitDone(target: PiSession, current: CurrentRun): void {
  recordThread(target)
  current.emit({
    runId: current.runId,
    kind: 'done',
    text: current.text,
    sessionId: target.sessionId,
    sessionPath: target.sessionPath,
    tools: current.tools,
  })
}

/** 结束当前一轮；有 error 时直接报错，否则先问 pi 要 session 文件再上报 done。 */
function finishRun(target: PiSession, error?: string): void {
  const current = target.current
  if (!current) return
  if (current.timer) clearTimeout(current.timer)
  target.current = null
  if (error) {
    if (target.pending?.current === current) {
      clearTimeout(target.pending.fallback)
      target.pending = null
    }
    current.emit({ runId: current.runId, kind: 'error', message: error })
    return
  }
  // 先询问会话文件再上报 done：页面记录后，下次新进程可恢复该会话。
  // 2 秒兜底避免慢响应卡住回复——仅凭 sessionId 也足以恢复。
  const fallback = setTimeout(() => {
    if (target.pending?.current !== current) return
    target.pending = null
    emitDone(target, current)
  }, 2_000)
  target.pending = { current, fallback }
  writeLine(target, { id: `stats-${current.runId}`, type: 'get_session_stats' })
}

/** 处理 pi 输出的一行 JSON 记录。 */
function handlePiRecord(target: PiSession, record: Record<string, unknown>): void {
  const type = String(record.type ?? '')
  const current = target.current

  if (type === 'response') {
    const command = String(record.command ?? '')
    const data = (record.data ?? {}) as Record<string, unknown>
    if (command === 'get_session_stats') {
      if (typeof data.sessionFile === 'string') target.sessionPath = data.sessionFile
      if (typeof data.sessionId === 'string') target.sessionId = data.sessionId
      const pending = target.pending
      target.pending = null
      if (pending) {
        clearTimeout(pending.fallback)
        emitDone(target, pending.current)
      }
    }
    if (command === 'get_state' && typeof data.sessionId === 'string') {
      target.sessionId = data.sessionId
      if (typeof data.sessionFile === 'string') target.sessionPath = data.sessionFile
    }
    return
  }

  if (!current) return

  if (type === 'message_update') {
    const event = (record.assistantMessageEvent ?? {}) as Record<string, unknown>
    if (event.type === 'text_delta' && typeof event.delta === 'string') {
      current.text += event.delta
      current.emit({ runId: current.runId, kind: 'delta', text: event.delta })
    }
    return
  }

  if (type === 'tool_execution_start' || type === 'tool_execution_end') {
    const name = String(record.toolName ?? record.name ?? 'tool')
    const status = type === 'tool_execution_start' ? 'start' : record.isError ? 'error' : 'end'
    const summary = String(record.toolCallId ?? '').slice(0, 8)
    current.tools.push({ name, status, summary })
    current.emit({ runId: current.runId, kind: 'tool', name, status, summary })
    return
  }

  if (type === 'extension_ui_request') {
    const method = String(record.method ?? '')
    if (method !== 'confirm') return // 其他扩展的状态 / 通知类请求忽略。
    current.emit({
      runId: current.runId,
      kind: 'permission',
      requestId: String(record.id ?? ''),
      title: String(record.title ?? '允许执行该工具？'),
      message: String(record.message ?? ''),
    })
    return
  }

  if (type === 'agent_settled') {
    finishRun(target)
  }
}

/** 仅结束进程（不产生运行事件）；用于配置变化或空闲回收。 */
function killProcess(target: PiSession): void {
  try {
    target.proc.stdin?.getWriter?.().releaseLock?.()
  } catch {
    // stdin 已关闭
  }
  try {
    target.proc.kill()
  } catch {
    // 进程已退出
  }
  if (target.pending) {
    clearTimeout(target.pending.fallback)
    target.pending = null
  }
}

/** 收集当前 tjs 环境变量（过滤 undefined，便于展开给子进程）。 */
function baseEnv(): Record<string, string> {
  const source = (tjs.env ?? {}) as Record<string, string | undefined>
  const out: Record<string, string> = {}
  for (const [key, value] of Object.entries(source)) {
    if (typeof value === 'string') out[key] = value
  }
  return out
}

/** 按当前配置拉起一个新的 pi RPC 子进程。 */
function spawnSession(cwd: string, sessionPath: string | null, sessionId: string | null): PiSession {
  const internal = internalMcp
  const args = [
    binary,
    ...piArgs({
      sessionsDir,
      sessionPath,
      sessionId,
      threadKey: RESIDENT_THREAD_KEY,
      model,
      policy,
      gatePath,
      agentDir: internal?.agentDir ?? null,
    }),
  ]
  const spawnOptions: {
    cwd: string
    stdin: 'pipe'
    stdout: 'pipe'
    stderr: 'pipe'
    env?: TjsEnv
  } = { cwd, stdin: 'pipe', stdout: 'pipe', stderr: 'pipe' }
  if (internal) {
    spawnOptions.env = { ...baseEnv(), [internal.envName]: internal.token }
  }
  const proc = tjs.spawn(args, spawnOptions)
  const next: PiSession = {
    proc,
    out: new JsonLineWriter(proc.stdin),
    cwd,
    policy,
    model,
    sessionId,
    sessionPath,
    current: null,
    pending: null,
  }
  readLines(proc.stdout, (line) => {
    try {
      handlePiRecord(next, JSON.parse(line) as Record<string, unknown>)
    } catch {
      // 半截行属于噪声；pi 只写完整记录。
    }
  })
  readLines(proc.stderr, (line) => log(`pi: ${line.slice(0, 200)}`))
  void proc.wait().then((status) => {
    if (session === next) session = null
    finishRun(next, `pi exited (${status.exit_status})`)
  })
  // 进程启动后立刻获取会话 id，方便首轮之前就能恢复。
  writeLine(next, { id: 'state-boot', type: 'get_state' })
  return next
}

/** 取出可复用的会话；目录、模型或权限档位变化时重启并恢复会话文件。 */
function ensureSession(cwd: string): PiSession {
  const existing = session
  if (
    existing &&
    sameCwd(existing.cwd, cwd) &&
    existing.policy === policy &&
    existing.model === model
  ) {
    return existing
  }
  const resumePath = existing?.sessionPath ?? thread?.sessionPath ?? null
  const resumeId = existing?.sessionId ?? thread?.sessionId ?? null
  if (existing) {
    killProcess(existing)
    session = null
  }
  const created = spawnSession(cwd, resumePath, resumeId)
  session = created
  return created
}

/** `sendPiPrompt` 的入参。 */
export interface SendPiPromptInput {
  cwd: string
  text: string
  runId: string
  emit: (event: AgentRunEvent) => void
}

/**
 * 向常驻 Agent 发送一条消息。
 *
 * 同一时刻只允许一轮运行：正在回答时直接拒绝并发出 error 事件，页面据此提示。
 */
export function sendPiPrompt(input: SendPiPromptInput): 'started' | 'rejected' {
  if (session?.current) {
    input.emit({ runId: input.runId, kind: 'error', message: '常驻 Agent 还在回答上一条，稍等' })
    return 'rejected'
  }
  const active = ensureSession(input.cwd)
  if (active.current) {
    input.emit({ runId: input.runId, kind: 'error', message: '常驻 Agent 还在回答上一条，稍等' })
    return 'rejected'
  }
  const timeoutMs = runTimeoutMs()
  const timer = setTimeout(() => {
    if (active.current?.runId !== input.runId) return
    const current = active.current
    const text = current.text.trim()
    if (text) {
      // 已经产出内容的慢响应不算失败：保留文本并按完成上报。
      if (current.timer) clearTimeout(current.timer)
      active.current = null
      emitDone(active, current)
    } else {
      finishRun(active, `超时（${Math.round(timeoutMs / 60_000)} 分钟没有输出）`)
    }
    killProcess(active)
    if (session === active) session = null
  }, timeoutMs)
  active.current = { runId: input.runId, text: '', tools: [], emit: input.emit, timer }
  writeLine(active, { id: input.runId, type: 'prompt', message: input.text })
  return 'started'
}

/** 回答确认门请求（页面上的「允许 / 拒绝」）。 */
export function respondAgentPermission(requestId: string, allow: boolean): boolean {
  if (!requestId || !session) return false
  writeLine(session, { type: 'extension_ui_response', id: requestId, confirmed: allow })
  return true
}

/** 停止当前进程（会话文件仍在磁盘，下次发送会恢复会话）；reason 会作为 error 事件上报。 */
export function stopAgent(reason = '已停止'): void {
  const current = session
  if (!current) return
  session = null
  killProcess(current)
  finishRun(current, reason)
}

/** 回收空闲进程；会话保持可恢复。返回回收数量。 */
export function reapIdleAgent(idleMs: number): number {
  const current = session
  if (!current || current.current) return 0
  const lastAt = thread?.lastAt ? Date.parse(thread.lastAt) || 0 : 0
  if (Date.now() - lastAt < idleMs) return 0
  killProcess(current)
  session = null
  return 1
}

/** 当前配置的工作目录（供服务层在不传 cwd 时兜底）。 */
export function agentDefaultCwd(): string {
  return defaultCwd
}
