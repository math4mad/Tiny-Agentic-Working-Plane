/**
 * MCP 状态 API（页面侧）。
 *
 * 只有 TinyJS 桌面端有后端；浏览器预览返回 null，
 * 由界面显示「仅桌面端可用」而不是报错。
 */
import { callBackend, hasDesktopBackend } from '@/lib/backend'
import { TASK_API, type McpStatus } from '@/shared/taskApi'

/** 当前环境是否提供 MCP 状态。 */
export const canReadMcpStatus: boolean = hasDesktopBackend

/** 读取 MCP 服务状态；无桌面后端时返回 null。 */
export function fetchMcpStatus(): Promise<McpStatus | null> {
  return callBackend<McpStatus>(TASK_API.mcpStatus)
}
