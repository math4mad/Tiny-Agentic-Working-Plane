import type {
  TaskCreateInput,
  TaskDeleteInput,
  TaskDeleteResult,
  TaskListQuery,
  TaskListResult,
  TaskMutationResult,
  TaskUpdateInput,
} from '../src/shared/taskApi'
import { TASK_API } from '../src/shared/taskApi'
import { mcpStatus } from './mcpService'
import * as taskService from './tasks'

/**
 * 后端 API 处理器表（页面通过 `tiny.api.call(name, payload)` 调用）。
 *
 * 这里只做参数形状检查，领域规则全部交给 `./tasks`，保证页面与 MCP 行为一致。
 */

/** 把未知 payload 断言为对象。 */
function asRecord(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null) throw new Error('请求参数必须是对象')
  return value as Record<string, unknown>
}

/** 读取必填字符串。 */
function requireString(value: unknown, label: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) throw new Error(`缺少 ${label}`)
  return value
}

export const api: Record<string, TinyApiHandler> = {
  [TASK_API.list]: async (payload): Promise<TaskListResult> => ({
    tasks: await taskService.listTasks((payload ?? {}) as TaskListQuery),
  }),

  [TASK_API.create]: async (payload): Promise<TaskMutationResult> => {
    const input = asRecord(payload) as unknown as TaskCreateInput
    requireString(input.draft?.title ?? '', '任务标题')
    return { task: await taskService.createTask(input.draft) }
  },

  [TASK_API.update]: async (payload): Promise<TaskMutationResult> => {
    const input = asRecord(payload) as unknown as TaskUpdateInput
    const id = requireString(input.id, '任务 id')
    return { task: await taskService.updateTask(id, input.patch ?? {}) }
  },

  [TASK_API.remove]: async (payload): Promise<TaskDeleteResult> => {
    const input = asRecord(payload) as unknown as TaskDeleteInput
    await taskService.deleteTask(requireString(input.id, '任务 id'))
    return { ok: true }
  },

  [TASK_API.mcpStatus]: (): unknown => mcpStatus(),
}
