// FP: fp-ts (Either, pipe) - 解码本地持久化数据，结构损坏时降级而不是崩溃。
import * as E from 'fp-ts/Either'
import { pipe } from 'fp-ts/function'
import {
  applyTaskPatch,
  makeTask,
  normalizeTask,
  TASK_BUCKETS,
  type Task,
  type TaskId,
  type TaskPatch,
  type TaskStatus,
  type TaskBucket,
} from '@/domain/task'
import type { NormalizedTaskDraft } from '@/domain/validation'
import { addDays, todayIso } from '@/domain/date'

/**
 * 本地模拟后端。
 *
 * 这一层刻意保持“服务端”语义：异步、以整体集合为单位读写、数据落地到
 * localStorage。后续接入真实后端或 MCP 时，只需替换这一层的实现，
 * todoSaga 与界面层无需改动。
 */

const STORAGE_KEY = 'working-plane.tasks.v1'

/** 模拟网络往返时间，让加载态在界面上可见。 */
const NETWORK_DELAY_MS = 120

/** 简单的异步延迟。 */
const delay = (ms: number = NETWORK_DELAY_MS): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms))

/** 判断一个未知值是否满足 Task 结构。 */
function isTask(value: unknown): value is Task {
  if (typeof value !== 'object' || value === null) return false
  const candidate = value as Record<string, unknown>
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.title === 'string' &&
    typeof candidate.notes === 'string' &&
    typeof candidate.createdAt === 'string' &&
    (candidate.dueDate === null || typeof candidate.dueDate === 'string') &&
    (candidate.completedAt === null || typeof candidate.completedAt === 'string') &&
    Array.isArray(candidate.tags) &&
    candidate.tags.every((tag) => typeof tag === 'string') &&
    (candidate.priority === undefined || typeof candidate.priority === 'string') &&
    (candidate.projectId === undefined ||
      candidate.projectId === null ||
      typeof candidate.projectId === 'string') &&
    (candidate.pinned === undefined || typeof candidate.pinned === 'boolean') &&
    isBucket(candidate.bucket) &&
    isStatus(candidate.status)
  )
}

/** 判断是否为合法归属清单。 */
function isBucket(value: unknown): value is TaskBucket {
  return typeof value === 'string' && (TASK_BUCKETS as readonly string[]).includes(value)
}

/** 判断是否为合法任务状态。 */
function isStatus(value: unknown): value is TaskStatus {
  return value === 'open' || value === 'in_progress' || value === 'completed'
}

/** 解码持久化数组；空值视为“尚未初始化”。 */
function decodeTasks(value: unknown): E.Either<string, Task[]> {
  if (value === null) return E.right([])
  if (!Array.isArray(value)) return E.left('任务数据不是数组')
  const valid = value.filter(isTask)
  return valid.length === value.length
    ? E.right(valid.map(normalizeTask))
    : E.left(`有 ${value.length - valid.length} 条任务数据无法识别，已忽略`)
}

/** 首次启动的示例数据，让界面不是空白。 */
function seedTasks(): Task[] {
  const today = todayIso()
  const now = new Date()
  return [
    makeTask(
      crypto.randomUUID(),
      {
        title: '梳理 Human-Agent 协作工作流',
        notes: '以任务卡为核心：问题 + 上下文 + 写回证据链。',
        bucket: 'today',
        dueDate: today,
        tags: ['workflow'],
      },
      now,
    ),
    makeTask(
      crypto.randomUUID(),
      {
        title: '为任务卡补上写回证据链',
        notes: '验收依据 = 可追溯的写回记录。',
        bucket: 'inbox',
        tags: ['evidence'],
      },
      now,
    ),
    makeTask(
      crypto.randomUUID(),
      {
        title: '设计服务端状态边界',
        notes: '任务实体由 Redux 管理，Saga 负责落盘。',
        bucket: 'anytime',
        dueDate: addDays(today, 2),
      },
      now,
    ),
    makeTask(
      crypto.randomUUID(),
      {
        title: '调研 TanStack Router 的嵌套路由',
        bucket: 'someday',
        tags: ['research'],
      },
      now,
    ),
  ]
}

/** 从 localStorage 读取任务集合；损坏时回退为空集合并保留原始数据。 */
function readTasks(): Task[] {
  let stored: string | null = null
  try {
    stored = localStorage.getItem(STORAGE_KEY)
  } catch {
    return []
  }

  if (stored === null) {
    const seeded = seedTasks()
    writeTasks(seeded)
    return seeded
  }

  return pipe(
    E.tryCatch(
      () => JSON.parse(stored) as unknown,
      () => '本地任务数据不是合法 JSON',
    ),
    E.chain(decodeTasks),
    E.getOrElse((): Task[] => []),
  )
}

/** 把任务集合整体写回 localStorage。 */
function writeTasks(tasks: Task[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks))
  } catch {
    // 存储不可用时保持内存态可继续使用，不打断界面。
  }
}

/** 读取全部任务（服务端状态的唯一入口）。 */
export async function listTasks(): Promise<Task[]> {
  await delay()
  return readTasks()
}

/** 创建任务，返回新建的完整任务。 */
export async function createTask(draft: NormalizedTaskDraft): Promise<Task> {
  await delay()
  const tasks = readTasks()
  const task = makeTask(crypto.randomUUID(), draft)
  writeTasks([task, ...tasks])
  return task
}

/** 局部更新任务，返回更新后的任务；任务不存在时抛错。 */
export async function updateTask(id: TaskId, patch: TaskPatch): Promise<Task> {
  await delay()
  const tasks = readTasks()
  const current = tasks.find((task) => task.id === id)
  if (!current) throw new Error('任务不存在或已被删除')

  const updated = applyTaskPatch(current, patch)
  writeTasks(tasks.map((task) => (task.id === id ? updated : task)))
  return updated
}

/** 删除任务。 */
export async function deleteTask(id: TaskId): Promise<void> {
  await delay()
  writeTasks(readTasks().filter((task) => task.id !== id))
}
