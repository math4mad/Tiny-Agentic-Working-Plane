// FP: fp-ts (Either, pipe) - 解码 tasks.json，文件损坏时降级为空集合而不是崩溃。
import * as E from 'fp-ts/Either'
import { pipe } from 'fp-ts/function'
import type { Task, TaskBucket, TaskStatus } from '../src/domain/task'
import { normalizeTask } from '../src/domain/task'

/**
 * 后端文件存储。
 *
 * 位置：`(await app.paths()).data/tasks.json`，随 TinyJS 应用数据目录走。
 * 所有写操作通过一个串行队列执行，避免页面保存与 Agent（MCP）写入互相覆盖。
 */

const FILE_NAME = 'tasks.json'

let dataDir = ''
let tasksFile = ''
let queue: Promise<unknown> = Promise.resolve()

/** 初始化存储：创建数据目录，并在首次启动时写入空集合。 */
export async function initStorage(app: TinyApp): Promise<void> {
  const paths = await app.paths()
  dataDir = paths.data
  tasksFile = `${dataDir}/${FILE_NAME}`
  await tjs.makeDir(dataDir, { recursive: true })
  try {
    await tjs.stat(tasksFile)
  } catch {
    await tjs.writeFile(tasksFile, '[]')
  }
}

/** 当前存储路径（供状态接口与描述文件使用）。 */
export function storagePaths(): { dataDir: string; tasksFile: string } {
  return { dataDir, tasksFile }
}

/** 判断一个未知值是否为合法任务结构。 */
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
    isBucket(candidate.bucket) &&
    isStatus(candidate.status)
  )
}

/** 合法归属清单。 */
function isBucket(value: unknown): value is TaskBucket {
  return value === 'inbox' || value === 'today' || value === 'anytime' || value === 'someday'
}

/** 合法任务状态。 */
function isStatus(value: unknown): value is TaskStatus {
  return value === 'open' || value === 'in_progress' || value === 'completed'
}

/** 解码 JSON 内容为任务数组。 */
function decodeTasks(text: string): E.Either<string, Task[]> {
  return pipe(
    E.tryCatch(
      () => JSON.parse(text) as unknown,
      () => 'tasks.json 不是合法 JSON',
    ),
    E.chain((value): E.Either<string, Task[]> => {
      if (!Array.isArray(value)) return E.left('tasks.json 的根节点不是数组')
      const valid = value.filter(isTask)
      return valid.length === value.length
        ? E.right(valid.map(normalizeTask))
        : E.left(`有 ${value.length - valid.length} 条任务数据无法识别`)
    }),
  )
}

/** 读取全部任务；文件损坏时返回空集合并打印一次日志。 */
export async function readTasks(): Promise<Task[]> {
  const bytes = await tjs.readFile(tasksFile)
  const text = new TextDecoder().decode(bytes)
  return pipe(
    decodeTasks(text),
    E.getOrElse((message): Task[] => {
      console.error(`working-plane storage: ${message}`)
      return []
    }),
  )
}

/** 串行执行写任务。 */
export function enqueue<T>(operation: () => Promise<T>): Promise<T> {
  const run = queue.then(operation, operation)
  queue = run.catch(() => undefined)
  return run
}

/** 整体写回任务集合。 */
export async function writeTasks(tasks: Task[]): Promise<void> {
  await tjs.writeFile(tasksFile, JSON.stringify(tasks, null, 2))
}
