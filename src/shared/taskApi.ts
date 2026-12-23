/**
 * 前后端共用的任务 API 契约。
 *
 * 后端 `backend/api.ts` 的处理器名与参数、前端 `src/api/tasks.ts` 的调用
 * 以及 MCP 工具共用这里的类型，避免两端手写两份形状。
 */
import type { IsoDate } from '../domain/date'
import type { Task, TaskBucket, TaskDraft, TaskId, TaskPatch, TaskStatus } from '../domain/task'
import type { ViewId } from '../domain/views'

/** 后端 API 方法名。 */
export const TASK_API = {
  list: 'tasks:list',
  create: 'tasks:create',
  update: 'tasks:update',
  remove: 'tasks:delete',
  mcpStatus: 'mcp:status',
} as const

/** 列出任务时的可选过滤条件。 */
export interface TaskListQuery {
  status?: TaskStatus
  bucket?: TaskBucket
  /** 视图过滤（与界面六个视图共用规则）。 */
  view?: ViewId
  /** 计算「今天」所用的日期；缺省为服务器本地日期。 */
  today?: IsoDate
}

/** `tasks:list` 的返回。 */
export interface TaskListResult {
  tasks: Task[]
}

/** `tasks:create` 的入参。 */
export interface TaskCreateInput {
  draft: TaskDraft
}

/** `tasks:update` 的入参。 */
export interface TaskUpdateInput {
  id: TaskId
  patch: TaskPatch
}

/** `tasks:delete` 的入参。 */
export interface TaskDeleteInput {
  id: TaskId
}

/** 单任务写操作的返回。 */
export interface TaskMutationResult {
  task: Task
}

/** 删除操作的返回。 */
export interface TaskDeleteResult {
  ok: true
}

/** MCP 工具的规模摘要（给设置面板与状态接口用）。 */
export interface McpToolSummary {
  total: number
}

/** `mcp:status` 的返回；`token` 只暴露给本机页面。 */
export interface McpStatus {
  enabled: boolean
  running: boolean
  port: number
  url: string | null
  token: string
  calls: number
  lastCallAt: string | null
  error: string | null
  tools: McpToolSummary
  /** 机器本地的描述文件路径，供其他 Agent 读取。 */
  descriptor: string | null
  /** 可直接粘进 MCP 客户端配置的片段。 */
  config: unknown
}
