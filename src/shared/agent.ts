/**
 * 常驻 Agent（pi）的前后端共享契约。
 *
 * 参照 Tiny-Todo 的「坐席（seat）」设计：后端拉起长期存活的 `pi --mode rpc`
 * 子进程，用 JSONL 在 stdin / stdout 上收发记录；页面只消费统一的
 * `AgentRunEvent` 流，不需要关心 pi 的协议细节。
 */

/** 常驻 Agent 使用的 CLI 标识。 */
export type AgentId = 'pi'

/** 权限档位：只读 / 每次写操作前确认 / 完全信任。 */
export type AgentPolicy = 'read' | 'confirm' | 'trust'

/** 全部权限档位（固定顺序，供设置面板渲染）。 */
export const AGENT_POLICIES: readonly AgentPolicy[] = ['read', 'confirm', 'trust'] as const

/** 权限档位的展示文案与说明。 */
export const AGENT_POLICY_META: Record<AgentPolicy, { label: string; hint: string }> = {
  read: {
    label: '只读',
    hint: '只允许 read / grep / find / ls，适合查资料与总结，不会修改工作区文件。',
  },
  confirm: {
    label: '确认',
    hint: '可以读写文件与执行命令，但每次 bash / edit / write 之前都会在面板里请求确认。',
  },
  trust: {
    label: '信任',
    hint: '不弹确认，pi 可自行读写文件与执行命令；仅在可信工作区使用。',
  },
}

/** 只读档位交给 pi 的工具集合（pi 的工具名）。 */
export const AGENT_READ_ONLY_TOOLS = ['read', 'grep', 'find', 'ls'] as const

/** 工具执行步骤的状态。 */
export type AgentToolStatus = 'start' | 'end' | 'error'

/** 一次工具调用在面板里留下的步骤快照。 */
export interface AgentToolStep {
  name: string
  status: AgentToolStatus
  /** 简短摘要（例如工具调用 id 的前 8 位）。 */
  summary: string
}

/**
 * 常驻 Agent 推送到页面的事件流。
 *
 * `delta` / `tool` / `permission` 用于实时渲染，`done` / `error` 表示本次
 * 运行结束；所有事件都带 `runId`，页面据此归属到对应的一轮对话。
 */
export type AgentRunEvent =
  | { runId: string; kind: 'delta'; text: string }
  | { runId: string; kind: 'tool'; name: string; status: AgentToolStatus; summary: string }
  | { runId: string; kind: 'status'; text: string }
  | { runId: string; kind: 'permission'; requestId: string; title: string; message: string }
  | {
      runId: string
      kind: 'done'
      text: string
      sessionId: string | null
      sessionPath: string | null
      tools: AgentToolStep[]
    }
  | { runId: string; kind: 'error'; message: string }

/** 持久化的 pi 会话指针；下次拉起进程时用它恢复上下文。 */
export interface AgentThread {
  backend: AgentId
  /** pi 进程的工作目录（工作区根目录）。 */
  cwd: string
  sessionId: string | null
  sessionPath: string | null
  lastAt: string
}

/** `agent:info` 返回的完整状态，供面板、侧栏与设置页展示。 */
export interface AgentInfo {
  /** pi CLI 是否可用。 */
  installed: boolean
  version: string | null
  /** 是否检测到本机 pi 凭证（`~/.pi/agent/auth.json`）。 */
  loggedIn: boolean | null
  binary: string | null
  /** 本次启动是否已有存活的 pi 子进程。 */
  running: boolean
  /** 是否正在回答某一轮消息。 */
  active: boolean
  sessions: number
  policy: AgentPolicy
  model: string | null
  /** pi 的运行目录（当前工作区根目录）。 */
  cwd: string
  /** 是否已把内部 MCP 入口注入 pi 的 agent dir。 */
  mcp: boolean
  sessionId: string | null
  lastAt: string | null
  error: string | null
  at: string
}

/** `agent:send` 的入参。 */
export interface AgentSendInput {
  text: string
}

/** `agent:send` 的返回。 */
export interface AgentSendResult {
  ok: boolean
  runId?: string
  error?: string
}

/** `agent:respond` 的入参：回答一次工具确认请求。 */
export interface AgentRespondInput {
  requestId: string
  allow: boolean
}

/** `agent:respond` / `agent:stop` / `agent:reset` 的返回。 */
export interface AgentOkResult {
  ok: boolean
}

/** `agent:set` 的入参：更新权限档位或模型（传 null 清空模型）。 */
export interface AgentSetInput {
  policy?: AgentPolicy
  model?: string | null
}

/** `agent:threads` 的返回：当前持久化的会话指针。 */
export interface AgentThreadsResult {
  thread: AgentThread | null
}

/** 后端 API 方法名。 */
export const AGENT_API = {
  info: 'agent:info',
  send: 'agent:send',
  respond: 'agent:respond',
  stop: 'agent:stop',
  reset: 'agent:reset',
  set: 'agent:set',
  threads: 'agent:threads',
} as const

/** 后端推送到页面的通道名（页面对应监听 `agent:event`）。 */
export const AGENT_EVENT = 'agent:event'

/** 常驻会话的固定 thread key；pi 用它生成默认会话名。 */
export const RESIDENT_THREAD_KEY = 'resident#pi'

/** 判断未知值是否为合法权限档位。 */
export function isAgentPolicy(value: unknown): value is AgentPolicy {
  return value === 'read' || value === 'confirm' || value === 'trust'
}

/** 组装 `pi --mode rpc` 子进程参数。 */
export interface PiArgsInput {
  /** pi 会话持久化目录（应用数据目录内）。 */
  sessionsDir: string
  /** 要恢复的会话文件路径或 id；缺省时新建。 */
  sessionPath?: string | null
  sessionId?: string | null
  /** 新会话的默认名称。 */
  threadKey: string
  /** 模型覆盖（provider/model）。 */
  model?: string | null
  /** 权限档位，决定工具白名单或是否挂载确认扩展。 */
  policy?: AgentPolicy
  /** 确认扩展（gate extension）的绝对路径。 */
  gatePath?: string | null
  /** 运行时生成的 pi agent dir（携带内部 MCP 配置）。 */
  agentDir?: string | null
}

/**
 * 纯函数：把权限档位与恢复参数映射成 pi 命令行参数。
 *
 * 保持纯函数便于测试与 smoke 断言：只读档位只给白名单工具，确认档位挂载
 * 扩展，信任档位不加限制。
 */
export function piArgs(input: PiArgsInput): string[] {
  const args = ['--mode', 'rpc']
  if (input.agentDir) args.push('--agent-dir', input.agentDir)
  args.push('--session-dir', input.sessionsDir)
  if (input.sessionPath) args.push('--session', input.sessionPath)
  else if (input.sessionId) args.push('--session', input.sessionId)
  else args.push('--name', input.threadKey.replace(/[^\w.:-]+/g, '-'))
  if (input.model) args.push('--model', input.model)

  const policy = input.policy ?? 'confirm'
  if (policy === 'read') args.push('--tools', AGENT_READ_ONLY_TOOLS.join(','))
  if (policy === 'confirm' && input.gatePath) args.push('--extension', input.gatePath)
  return args
}
