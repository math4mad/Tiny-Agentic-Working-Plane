// FP: fp-ts (Either) - 复用领域校验，把校验错误转成后端异常。
import * as E from 'fp-ts/Either'
import { todayIso } from '../src/domain/date'
import { applyTaskPatch, makeTask, sortTasks, type Task, type TaskDraft, type TaskId, type TaskPatch } from '../src/domain/task'
import { validateTaskDraft } from '../src/domain/validation'
import { tasksForView } from '../src/domain/views'
import type { TaskListQuery } from '../src/shared/taskApi'
import { makeId } from './ids'
import { enqueue, readTasks, writeTasks } from './storage'

/**
 * 任务服务：页面与 MCP 共用的唯一读写入口。
 *
 * 这一层只处理领域规则（校验、排序、视图过滤），不关心调用方是 UI 还是 Agent。
 */

/** 按条件读取任务；`view` 过滤与界面使用同一套规则。 */
export async function listTasks(query: TaskListQuery = {}): Promise<Task[]> {
  const tasks = await readTasks()
  const filtered = tasks.filter((task) => {
    if (query.status !== undefined && task.status !== query.status) return false
    if (query.bucket !== undefined && task.bucket !== query.bucket) return false
    return true
  })

  if (query.view !== undefined) {
    return tasksForView(filtered, query.view, query.today ?? todayIso())
  }
  return sortTasks(filtered)
}

/** 按 id 读取单个任务，不存在时返回 null。 */
export async function getTask(id: TaskId): Promise<Task | null> {
  const tasks = await readTasks()
  return tasks.find((task) => task.id === id) ?? null
}

/** 校验并创建任务。 */
export async function createTask(draft: TaskDraft): Promise<Task> {
  const validated = validateTaskDraft(draft)
  if (E.isLeft(validated)) throw new Error(validated.left[0].message)

  return enqueue(async () => {
    const tasks = await readTasks()
    const task = makeTask(makeId(), validated.right)
    await writeTasks([task, ...tasks])
    return task
  })
}

/** 局部更新任务；标题被清空时拒绝写入。 */
export async function updateTask(id: TaskId, patch: TaskPatch): Promise<Task> {
  const title = patch.title?.trim()
  if (title !== undefined && title.length === 0) throw new Error('任务标题不能为空')
  const normalized: TaskPatch = title === undefined ? patch : { ...patch, title }

  return enqueue(async () => {
    const tasks = await readTasks()
    const current = tasks.find((task) => task.id === id)
    if (!current) throw new Error('任务不存在或已被删除')

    const updated = applyTaskPatch(current, normalized)
    await writeTasks(tasks.map((task) => (task.id === id ? updated : task)))
    return updated
  })
}

/** 删除任务；不存在时视为已删除。 */
export async function deleteTask(id: TaskId): Promise<void> {
  await enqueue(async () => {
    const tasks = await readTasks()
    await writeTasks(tasks.filter((task) => task.id !== id))
  })
}
