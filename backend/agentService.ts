/**
 * 常驻 Agent 的生命周期与设置：初始化 pi 运行时、内部 MCP 注入、会话指针
 * 与模型 / 权限偏好的持久化，以及供 `agent:*` API 调用的业务入口。
 *
 * 所有偏好与会话指针保存在应用数据目录的 store 中（按机器保存，不写进随
 * Git 走的工作区）；pi 的子进程与会话目录也都在应用数据目录内。
 */
import type {
  AgentInfo,
  AgentOkResult,
  AgentPolicy,
  AgentRunEvent,
  AgentSendResult,
  AgentSetInput,
  AgentThread,
  AgentThreadsResult,
} from '../src/shared/agent'
import { AGENT_EVENT, isAgentPolicy } from '../src/shared/agent'
import { probePi } from './agentProbe'
import {
  agentRuntimeInfo,
  applyAgentRuntimeConfig,
  clearAgentThread,
  configureAgentRuntime,
  currentAgentThread,
  reapIdleAgent,
  respondAgentPermission,
  sendPiPrompt,
  setAgentInternalMcp,
  stopAgent,
} from './agentRuntime'
import { mcpStatus } from './mcpService'
import { PI_INTERNAL_TOKEN_ENV, preparePiInternalAgentDir } from './piAgentDir'
import { ensureGateExtension } from './piGate'
import { workspaceInfo } from './storage'

/** 权限 / 模型偏好的持久化键。 */
const PREFS_KEY = 'agent.prefs'

/** 会话指针的持久化键。 */
const THREAD_KEY = 'agent.thread'

/** 空闲回收阈值：15 分钟无对话则结束子进程（会话磁盘文件仍可恢复）。 */
const IDLE_REAP_MS = 15 * 60_000

/** 持久化在 store 里的偏好形状。 */
interface AgentPrefs {
  policy: AgentPolicy
  model: string | null
}

let appRef: TinyApp | null = null
let prefs: AgentPrefs = { policy: 'confirm', model: null }
let reapTimer: ReturnType<typeof setInterval> | null = null
let internalMcpReady = false
let probeBinary: string | null = null
let lastError: string | null = null

/** 校验并规范化从 store 读出的偏好。 */
function normalizePrefs(raw: unknown): AgentPrefs {
  const record = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>
  return {
    policy: isAgentPolicy(record.policy) ? record.policy : 'confirm',
    model:
      typeof record.model === 'string' && record.model.trim().length > 0
        ? record.model.trim()
        : null,
  }
}

/** 校验并规范化从 store 读出的会话指针。 */
function normalizeThread(raw: unknown): AgentThread | null {
  if (typeof raw !== 'object' || raw === null) return null
  const record = raw as Record<string, unknown>
  if (record.backend !== 'pi') return null
  if (typeof record.cwd !== 'string' || record.cwd.length === 0) return null
  return {
    backend: 'pi',
    cwd: record.cwd,
    sessionId: typeof record.sessionId === 'string' ? record.sessionId : null,
    sessionPath: typeof record.sessionPath === 'string' ? record.sessionPath : null,
    lastAt:
      typeof record.lastAt === 'string' && record.lastAt.length > 0
        ? record.lastAt
        : new Date().toISOString(),
  }
}

/** 把会话指针写回 store（失败不影响当前进程）。 */
async function persistThread(thread: AgentThread | null): Promise<void> {
  if (!appRef) return
  try {
    await appRef.store.set(THREAD_KEY, thread)
  } catch {
    // 会话文件本身已在磁盘上，下次仍可尝试恢复。
  }
}

/** 保存偏好。 */
async function persistPrefs(): Promise<void> {
  if (!appRef) return
  try {
    await appRef.store.set(PREFS_KEY, prefs)
  } catch {
    // 内存中的值在本次运行内仍然有效。
  }
}

/**
 * 初始化常驻 Agent：加载偏好与会话指针，探测 pi，写入确认门扩展，
 * 生成携带内部 MCP 占位符的 agent dir，并配置 RPC 运行时。
 */
export async function initAgent(app: TinyApp): Promise<void> {
  appRef = app
  const paths = await app.paths()

  try {
    prefs = normalizePrefs(await app.store.get(PREFS_KEY))
  } catch {
    prefs = { policy: 'confirm', model: null }
  }

  let savedThread: AgentThread | null = null
  try {
    savedThread = normalizeThread(await app.store.get(THREAD_KEY))
  } catch {
    savedThread = null
  }

  const probe = await probePi(paths.home)
  probeBinary = probe.binary
  lastError = probe.error

  const gate = await ensureGateExtension(paths.data)

  // 内部 MCP：只有本地 MCP 服务运行时才注入；token 只通过子进程环境变量传递。
  const mcp = mcpStatus()
  internalMcpReady = false
  if (mcp.running && mcp.url) {
    const prepared = await preparePiInternalAgentDir({
      home: paths.home,
      baseDir: `${paths.data}/pi-agent`,
      url: mcp.url,
      envName: PI_INTERNAL_TOKEN_ENV,
    })
    if (prepared) {
      setAgentInternalMcp({
        agentDir: prepared.agentDir,
        token: mcp.token,
        envName: prepared.envName,
      })
      internalMcpReady = true
    }
  }
  if (!internalMcpReady) setAgentInternalMcp(null)

  const info = await workspaceInfo()
  configureAgentRuntime({
    sessionsDir: `${paths.data}/pi-sessions`,
    cwd: info.rootDir,
    thread: savedThread,
    model: prefs.model,
    policy: prefs.policy,
    gatePath: gate?.path ?? null,
    binary: probe.binary ?? 'pi',
    log: (message) => console.log(`working-plane agent: ${message}`),
    onThread: (thread) => {
      void persistThread(thread)
    },
  })

  if (reapTimer) clearInterval(reapTimer)
  reapTimer = setInterval(() => {
    const closed = reapIdleAgent(IDLE_REAP_MS)
    if (closed > 0) console.log('working-plane agent: reaped idle pi session')
  }, 60_000)
  ;(reapTimer as { unref?: () => void }).unref?.()
}

/** 应用退出时释放子进程与定时器。 */
export function shutdownAgent(): void {
  if (reapTimer) {
    clearInterval(reapTimer)
    reapTimer = null
  }
  stopAgent('应用正在退出')
}

/** 组装 `agent:info` 返回的完整状态。 */
export async function agentInfo(app: TinyApp): Promise<AgentInfo> {
  const paths = await app.paths()
  const probe = await probePi(paths.home)
  probeBinary = probe.binary
  lastError = probe.error ?? lastError
  const runtime = agentRuntimeInfo()
  const thread = currentAgentThread()
  let cwd = ''
  try {
    cwd = (await workspaceInfo()).rootDir
  } catch {
    cwd = ''
  }
  return {
    installed: probe.installed,
    version: probe.version,
    loggedIn: probe.loggedIn,
    binary: probe.binary ?? probeBinary,
    running: runtime.running,
    active: runtime.active,
    sessions: runtime.sessions,
    policy: prefs.policy,
    model: prefs.model,
    cwd,
    mcp: internalMcpReady && mcpStatus().running,
    sessionId: thread?.sessionId ?? null,
    lastAt: thread?.lastAt ?? null,
    error: probe.error ?? lastError,
    at: new Date().toISOString(),
  }
}

/** 生成一次运行的 id。 */
function makeRunId(): string {
  return `agent_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
}

/**
 * 向常驻 Agent 发送一条消息：立即返回 runId，回答通过 `agent:event` 流式推送。
 */
export async function agentSend(
  app: TinyApp,
  input: { text?: unknown },
): Promise<AgentSendResult> {
  const text = typeof input.text === 'string' ? input.text.trim() : ''
  if (!text) return { ok: false, error: '消息不能为空' }

  const paths = await app.paths()
  const probe = await probePi(paths.home)
  probeBinary = probe.binary
  if (!probe.installed || !probe.binary) {
    const reason = probe.error ? `：${probe.error}` : ''
    return { ok: false, error: `未找到可用的 pi CLI${reason}` }
  }

  let cwd = ''
  try {
    cwd = (await workspaceInfo()).rootDir
  } catch (cause) {
    return { ok: false, error: cause instanceof Error ? cause.message : String(cause) }
  }

  const runId = makeRunId()
  const emit = (event: AgentRunEvent): void => {
    try {
      app.push(AGENT_EVENT, event)
    } catch {
      // 窗口已关闭时推送失败，不影响后端运行。
    }
  }
  try {
    const outcome = sendPiPrompt({ cwd, text, runId, emit })
    if (outcome === 'rejected') {
      return { ok: false, error: '常驻 Agent 还在回答上一条，稍等' }
    }
    return { ok: true, runId }
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : String(cause)
    lastError = message
    return { ok: false, error: `无法启动 pi：${message}` }
  }
}

/** 回答一次工具确认请求。 */
export function agentRespond(input: { requestId?: unknown; allow?: unknown }): AgentOkResult {
  const requestId = typeof input.requestId === 'string' ? input.requestId : ''
  if (!requestId) return { ok: false }
  return { ok: respondAgentPermission(requestId, input.allow === true) }
}

/** 停止当前运行（会话文件保留，下次可恢复）。 */
export function agentStop(): AgentOkResult {
  stopAgent('已停止')
  return { ok: true }
}

/** 重置会话：停止进程并丢弃会话指针，下一条消息开启全新 pi 会话。 */
export function agentReset(): AgentOkResult {
  stopAgent('会话已重置')
  clearAgentThread()
  return { ok: true }
}

/** 读取当前会话指针。 */
export function agentThreads(): AgentThreadsResult {
  return { thread: currentAgentThread() }
}

/** 更新权限档位 / 模型并立即作用于下一次运行。 */
export async function agentSet(app: TinyApp, input: AgentSetInput): Promise<AgentInfo> {
  if (input.policy !== undefined) {
    if (!isAgentPolicy(input.policy)) throw new Error('未知的权限档位')
    prefs = { ...prefs, policy: input.policy }
  }
  if (input.model !== undefined) {
    const cleaned = typeof input.model === 'string' ? input.model.trim() : ''
    prefs = { ...prefs, model: cleaned.length > 0 ? cleaned : null }
  }
  await persistPrefs()
  applyAgentRuntimeConfig({ policy: prefs.policy, model: prefs.model })
  return agentInfo(app)
}
