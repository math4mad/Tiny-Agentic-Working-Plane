// FP: fp-ts (Either) - 浏览器回退路径上的校验错误处理。
import * as E from 'fp-ts/Either'
import type { Task, TaskDraft, TaskId, TaskPatch } from '@/domain/task'
import { validateTaskDraft } from '@/domain/validation'
import { callBackend } from '@/lib/backend'
import {
  TASK_API,
  type TaskCreateInput,
  type TaskDeleteInput,
  type TaskListResult,
  type TaskMutationResult,
  type TaskUpdateInput,
} from '@/shared/taskApi'
import * as store from '@/server/taskStore'

/**
 * 任务 API（客户端契约层）。
 *
 * 数据来源按运行环境切换：
 * - TinyJS 桌面端：调用后端 `tasks:*`，与 MCP 读写同一份 `tasks.json`；
 * - 普通浏览器：回退到 `src/server/taskStore.ts` 的 localStorage 实现。
 *
 * 两条路径共享相同的领域校验与返回形状，界面无需感知差异。
 */

/** React Query 缓存键集中定义，避免字符串散落在组件里。 */
export const taskKeys = {
  all: ['tasks'] as const,
  detail: (id: TaskId) => ['tasks', id] as const,
}

/** 获取全部任务。 */
export async function fetchTasks(): Promise<Task[]> {
  const remote = await callBackend<TaskListResult>(TASK_API.list)
  if (remote) return remote.tasks
  return store.listTasks()
}

/** 校验后创建任务；有后端时由后端校验并落盘。 */
export async function createTask(draft: TaskDraft): Promise<Task> {
  const remote = await callBackend<TaskMutationResult>(TASK_API.create, {
    draft,
  } satisfies TaskCreateInput)
  if (remote) return remote.task

  const result = validateTaskDraft(draft)
  if (E.isLeft(result)) throw new Error(result.left[0].message)
  return store.createTask(result.right)
}

/** 局部更新任务；标题被清空时拒绝写入。 */
export async function updateTask(id: TaskId, patch: TaskPatch): Promise<Task> {
  const remote = await callBackend<TaskMutationResult>(TASK_API.update, {
    id,
    patch,
  } satisfies TaskUpdateInput)
  if (remote) return remote.task

  const title = patch.title?.trim()
  if (title !== undefined && title.length === 0) throw new Error('任务标题不能为空')
  return store.updateTask(id, title === undefined ? patch : { ...patch, title })
}

/** 删除任务。 */
export async function removeTask(id: TaskId): Promise<void> {
  const remote = await callBackend<{ ok: true }>(TASK_API.remove, { id } satisfies TaskDeleteInput)
  if (remote) return
  return store.deleteTask(id)
}
