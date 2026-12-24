// FP: fp-ts (Either, pipe) - 解码 tasks.json，文件损坏时降级为空集合而不是崩溃。
import * as E from 'fp-ts/Either'
import { pipe } from 'fp-ts/function'
import { TASK_BUCKETS, normalizeTask } from '../src/domain/task'
import type { Task, TaskBucket, TaskStatus } from '../src/domain/task'

/**
 * 后端文件存储（随 Git 仓库走）。
 *
 * 工作区根目录记录在应用数据目录的 `workspace.json`：
 *   { "root": "/Users/mac/AgenticWorkingPlane" }
 *
 * 真正的数据放在 `<root>/.agentworkingplane/`：
 *   workspace.json / tasks.json / task-activity.json / research.json
 *   context-map.json / Memo/ / Review/ / Research/
 *
 * 所有写任务操作通过一个串行队列执行，避免页面保存与 Agent（MCP）写入互相覆盖。
 */

/** 仓库内的数据目录名。 */
export const WORKSPACE_DIR = '.agentworkingplane'

/** 应用数据目录里的根路径指针文件。 */
const CONFIG_FILE = 'workspace.json'

/** 仓库身份文件。 */
const META_FILE = 'workspace.json'

/** 默认工作区目录名。 */
const DEFAULT_ROOT_NAME = 'AgenticWorkingPlane'

let rootDir = ''
let dataDir = ''
let tasksFile = ''
let appDataDir = ''
let queue: Promise<unknown> = Promise.resolve()

/** 工作区信息（供 API 与状态展示）。 */
export interface WorkspaceInfo {
  rootDir: string
  dataDir: string
  workspaceId: string
  name: string
}

/** 仓库身份文件结构。 */
interface WorkspaceMeta {
  version: number
  workspaceId: string
  name: string
  createdAt: string
}

/** 判断路径是否存在。 */
async function exists(path: string): Promise<boolean> {
  try {
    await tjs.stat(path)
    return true
  } catch {
    return false
  }
}

/** 读取 JSON；失败返回 null。 */
async function readJson(path: string): Promise<unknown | null> {
  try {
    const text = new TextDecoder().decode(await tjs.readFile(path))
    return JSON.parse(text) as unknown
  } catch {
    return null
  }
}

/** 目录名取最后一段，作为工作区名称。 */
function baseName(path: string): string {
  const parts = path.split('/').filter((part) => part.length > 0)
  return parts[parts.length - 1] ?? 'workspace'
}

/** 规范化根路径：去尾斜杠，必须是绝对路径。 */
function normalizeRoot(path: string): string {
  const trimmed = path.trim().replace(/\/+$/, '')
  if (!trimmed.startsWith('/')) throw new Error('工作区路径必须是绝对路径')
  if (trimmed.includes(WORKSPACE_DIR)) throw new Error('请填写工作区根目录，而不是 .agentworkingplane 目录')
  return trimmed
}

/** 读取仓库身份；缺失或损坏时重建。 */
async function ensureMeta(): Promise<WorkspaceMeta> {
  const path = `${dataDir}/${META_FILE}`
  const parsed = await readJson(path)
  const candidate = parsed as Partial<WorkspaceMeta> | null
  if (
    candidate !== null &&
    typeof candidate === 'object' &&
    typeof candidate.workspaceId === 'string' &&
    candidate.workspaceId.length > 0
  ) {
    return {
      version: typeof candidate.version === 'number' ? candidate.version : 1,
      workspaceId: candidate.workspaceId,
      name: typeof candidate.name === 'string' ? candidate.name : baseName(rootDir),
      createdAt:
        typeof candidate.createdAt === 'string' ? candidate.createdAt : new Date().toISOString(),
    }
  }

  const meta: WorkspaceMeta = {
    version: 1,
    workspaceId: crypto.randomUUID(),
    name: baseName(rootDir),
    createdAt: new Date().toISOString(),
  }
  await tjs.writeFile(path, JSON.stringify(meta, null, 2))
  return meta
}

/** 把旧应用数据目录里的任务、协作记录与正文复制到新工作区。 */
async function migrateLegacy(legacyDir: string): Promise<void> {
  const legacyTasks = `${legacyDir}/tasks.json`
  if (!(await exists(legacyTasks))) return

  const tasksText = new TextDecoder().decode(await tjs.readFile(legacyTasks))
  await tjs.writeFile(tasksFile, tasksText)

  const legacyActivity = `${legacyDir}/task-activity.json`
  const activity = await readJson(legacyActivity)
  if (activity !== null) {
    await tjs.writeFile(`${dataDir}/task-activity.json`, JSON.stringify(activity, null, 2))
    const index = activity as {
      memos?: Array<{ file?: unknown }>
      reviews?: Array<{ file?: unknown }>
    }
    const files = [
      ...(index.memos ?? []).map((item) => item.file),
      ...(index.reviews ?? []).map((item) => item.file),
    ].filter((file): file is string => typeof file === 'string' && file.length > 0)

    for (const file of files) {
      const source = `${legacyDir}/${file}`
      if (!(await exists(source))) continue
      const bytes = await tjs.readFile(source)
      await tjs.writeFile(`${dataDir}/${file}`, bytes)
    }
  }
}

/** 确保目录结构、索引文件与身份文件齐全（可选迁移旧数据）。 */
async function prepareWorkspace(root: string, migrate: boolean): Promise<WorkspaceMeta> {
  rootDir = normalizeRoot(root)
  dataDir = `${rootDir}/${WORKSPACE_DIR}`
  tasksFile = `${dataDir}/tasks.json`

  await tjs.makeDir(`${dataDir}/Memo`, { recursive: true })
  await tjs.makeDir(`${dataDir}/Review`, { recursive: true })
  await tjs.makeDir(`${dataDir}/Research`, { recursive: true })

  if (migrate && !(await exists(tasksFile))) await migrateLegacy(appDataDir)
  if (!(await exists(tasksFile))) await tjs.writeFile(tasksFile, '[]')

  const activityFile = `${dataDir}/task-activity.json`
  if (!(await exists(activityFile))) {
    await tjs.writeFile(activityFile, JSON.stringify({ memos: [], submissions: [], reviews: [] }, null, 2))
  }

  const researchFile = `${dataDir}/research.json`
  if (!(await exists(researchFile))) {
    await tjs.writeFile(researchFile, JSON.stringify({ reports: [] }, null, 2))
  }

  const contextFile = `${dataDir}/context-map.json`
  if (!(await exists(contextFile))) {
    await tjs.writeFile(
      contextFile,
      JSON.stringify({ version: 1, generatedAt: new Date().toISOString(), entries: [] }, null, 2),
    )
  }

  return ensureMeta()
}

/** 初始化存储：读取根目录指针，准备 `.agentworkingplane/`。 */
export async function initStorage(app: TinyApp): Promise<void> {
  const paths = await app.paths()
  appDataDir = paths.data
  await tjs.makeDir(appDataDir, { recursive: true })

  const configPath = `${appDataDir}/${CONFIG_FILE}`
  const config = (await readJson(configPath)) as { root?: unknown } | null
  const configured =
    config !== null && typeof config.root === 'string' && config.root.trim().length > 0
      ? config.root
      : `${paths.home}/${DEFAULT_ROOT_NAME}`

  await prepareWorkspace(configured, true)
  await tjs.writeFile(configPath, JSON.stringify({ root: rootDir }, null, 2))
}

/** 当前存储路径（供状态接口与描述文件使用）。 */
export function storagePaths(): { rootDir: string; dataDir: string; tasksFile: string } {
  return { rootDir, dataDir, tasksFile }
}

/** 读取工作区信息。 */
export async function workspaceInfo(): Promise<WorkspaceInfo> {
  const meta = await ensureMeta()
  return { rootDir, dataDir, workspaceId: meta.workspaceId, name: meta.name }
}

/**
 * 切换工作区根目录。
 *
 * 只切换读取位置，不搬移旧数据：调用方负责提示用户自行复制或 clone。
 */
export async function setWorkspaceRoot(root: string): Promise<WorkspaceInfo> {
  await prepareWorkspace(root, false)
  await tjs.writeFile(`${appDataDir}/${CONFIG_FILE}`, JSON.stringify({ root: rootDir }, null, 2))
  return workspaceInfo()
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
    (candidate.pinned === undefined || typeof candidate.pinned === 'boolean') &&
    isBucket(candidate.bucket) &&
    isStatus(candidate.status)
  )
}

/** 合法归属清单。 */
function isBucket(value: unknown): value is TaskBucket {
  return typeof value === 'string' && (TASK_BUCKETS as readonly string[]).includes(value)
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
