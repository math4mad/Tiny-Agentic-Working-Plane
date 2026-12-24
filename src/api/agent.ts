/**
 * 常驻 Agent（pi）的页面侧 API 封装。
 *
 * 约定与 MCP 状态接口一致：浏览器预览没有桌面后端时返回 null / 空取消函数，
 * 界面据此显示「仅桌面端可用」而不是抛错。
 */
import { callBackend, hasDesktopBackend, onBackendEvent } from '@/lib/backend'
import {
  AGENT_API,
  AGENT_EVENT,
  type AgentInfo,
  type AgentOkResult,
  type AgentRunEvent,
  type AgentSendResult,
  type AgentSetInput,
  type AgentThreadsResult,
} from '@/shared/agent'

/** 当前环境是否可驱动常驻 Agent。 */
export const canUseResidentAgent: boolean = hasDesktopBackend

/** 读取常驻 Agent 状态（pi 探测、运行状态、权限与模型）。 */
export function fetchAgentInfo(): Promise<AgentInfo | null> {
  return callBackend<AgentInfo>(AGENT_API.info)
}

/** 发送一条消息；回答通过 `onAgentEvent` 流式返回。 */
export async function sendAgentMessage(text: string): Promise<AgentSendResult> {
  const result = await callBackend<AgentSendResult>(AGENT_API.send, { text })
  return result ?? { ok: false, error: '常驻 Agent 仅在 TinyJS 桌面端可用' }
}

/** 回答一次工具确认请求（允许 / 拒绝）。 */
export async function respondAgentPermission(requestId: string, allow: boolean): Promise<boolean> {
  const result = await callBackend<AgentOkResult>(AGENT_API.respond, { requestId, allow })
  return result?.ok === true
}

/** 停止当前运行（保留会话文件）。 */
export async function stopResidentAgent(): Promise<void> {
  await callBackend<AgentOkResult>(AGENT_API.stop)
}

/** 重置会话：清空 pi 会话指针，下一条消息开启新会话。 */
export async function resetResidentAgent(): Promise<boolean> {
  const result = await callBackend<AgentOkResult>(AGENT_API.reset)
  return result?.ok === true
}

/** 更新权限档位或模型，返回最新状态。 */
export function setResidentAgentPrefs(input: AgentSetInput): Promise<AgentInfo | null> {
  return callBackend<AgentInfo>(AGENT_API.set, input)
}

/** 读取当前持久化的会话指针。 */
export function fetchAgentThreads(): Promise<AgentThreadsResult | null> {
  return callBackend<AgentThreadsResult>(AGENT_API.threads)
}

/** 订阅后端推送的常驻 Agent 事件；返回取消订阅函数。 */
export function onAgentEvent(listener: (event: AgentRunEvent) => void): () => void {
  if (!hasDesktopBackend) return () => undefined
  return onBackendEvent(AGENT_EVENT, (payload) => {
    const event = payload as AgentRunEvent | null
    if (!event || typeof event.runId !== 'string') return
    listener(event)
  })
}
