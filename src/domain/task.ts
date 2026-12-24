// FP: fp-ts (pipe, Ord, Array) - 任务视图归类与排序。
import { pipe } from 'fp-ts/function'
import * as A from 'fp-ts/Array'
import * as Ord from 'fp-ts/Ord'
import { compareIso, todayIso, type IsoDate } from './date'

/** 任务标识（服务端/本地生成的 UUID）。 */
export type TaskId = string

/** 任务生命周期状态：待办、进行中或已完成（完成后进入日志 / Logbook）。 */
export type TaskStatus = 'open' | 'in_progress' | 'completed'

/** 任务归属清单的合法取值（收件箱 / 今天 / 随时 / 某天 / 暂缓）。 */
export const TASK_BUCKETS = ['inbox', 'today', 'anytime', 'someday', 'pending'] as const

/** 任务的归属清单：收件箱 / 今天 / 随时 / 某天 / 暂缓（提出了但暂不执行）。 */
export type TaskBucket = (typeof TASK_BUCKETS)[number]

/** 任务优先级，用于项目看板与列表的视觉强调。 */
export const TASK_PRIORITIES = ['high', 'medium', 'low'] as const

/** 优先级取值。 */
export type TaskPriority = (typeof TASK_PRIORITIES)[number]

/**
 * 任务（Task Card 的最小实现）。
 *
 * 设计要点：`bucket` 表达“用户把它放在哪里”，`dueDate` 表达“什么时候到期”，
 * 两者分开后，视图归类（见 `views.ts`）就是纯函数，便于后续接入 Agent 工作流。
 * `projectId` 把任务挂到项目主页与看板，`priority` 用于排序与视觉强调。
 */
export interface Task {
  id: TaskId
  title: string
  notes: string
  bucket: TaskBucket
  status: TaskStatus
  priority: TaskPriority
  projectId: string | null
  dueDate: IsoDate | null
  tags: string[]
  /** 是否置顶：置顶任务排在同一状态分组的最前，参照 Tiny-Todo 的 Pin to top。 */
  pinned: boolean
  createdAt: string
  completedAt: string | null
}

/** 新建任务时允许提交的字段（均为可选，缺省值由 `makeTask` 补齐）。 */
export interface TaskDraft {
  title: string
  notes?: string
  bucket?: TaskBucket
  priority?: TaskPriority
  projectId?: string | null
  dueDate?: IsoDate | null
  tags?: string[]
  pinned?: boolean
}

/** 局部更新任务的字段集合，未出现的字段保持不变。 */
export interface TaskPatch {
  title?: string
  notes?: string
  bucket?: TaskBucket
  status?: TaskStatus
  priority?: TaskPriority
  projectId?: string | null
  dueDate?: IsoDate | null
  tags?: string[]
  pinned?: boolean
}

/** 用草稿和当前时间构造一个完整任务；这是唯一允许创建 Task 字面量的地方。 */
export function makeTask(id: TaskId, draft: TaskDraft, now: Date = new Date()): Task {
  const bucket = draft.bucket ?? 'inbox'
  return {
    id,
    title: draft.title.trim(),
    notes: draft.notes?.trim() ?? '',
    bucket,
    status: 'open',
    priority: draft.priority ?? 'medium',
    projectId: draft.projectId ?? null,
    // Pending 暂缓任务不安排日期：统一在领域层归一化，外部 API / MCP 写入同样生效。
    dueDate: bucket === 'pending' ? null : (draft.dueDate ?? null),
    tags: draft.tags ?? [],
    pinned: draft.pinned ?? false,
    createdAt: now.toISOString(),
    completedAt: null,
  }
}

/** 应用局部更新，并维护 `completedAt` 与状态之间的一致性。 */
export function applyTaskPatch(task: Task, patch: TaskPatch, now: Date = new Date()): Task {
  // API / MCP 边界上可能带显式 undefined（JSON 里不存在该字段），
  // 合并前丢弃，避免把已有字段覆盖成 undefined。
  const defined = Object.fromEntries(
    Object.entries(patch).filter(([, value]) => value !== undefined),
  ) as TaskPatch
  const next: Task = { ...task, ...defined }
  // 移入（或更新后处于）Pending 时强制清空到期日，避免旧日期残留并在移出后复活。
  const normalized: Task = next.bucket === 'pending' ? { ...next, dueDate: null } : next
  if (!patch.status || patch.status === task.status) return normalized
  return {
    ...normalized,
    completedAt: patch.status === 'completed' ? now.toISOString() : null,
  }
}

/** 把任意比较结果收敛为 fp-ts 的 Ordering（-1 / 0 / 1）。 */
const toOrdering = (value: number): -1 | 0 | 1 => (value < 0 ? -1 : value > 0 ? 1 : 0)

/** 任务的展示排序：未完成优先（进行中在前），同状态内置顶优先，其次按到期日升序（无日期靠后），最后按创建时间降序。 */
export const taskOrd: Ord.Ord<Task> = {
  equals: (a, b) => compareTaskOrder(a, b) === 0,
  compare: (a, b) => toOrdering(compareTaskOrder(a, b)),
}

/** 状态的排序权重：进行中 → 待办 → 已完成。 */
const STATUS_RANK: Record<TaskStatus, number> = {
  in_progress: 0,
  open: 1,
  completed: 2,
}

/** 任务排序的核心比较函数。 */
function compareTaskOrder(a: Task, b: Task): number {
  if (a.status !== b.status) return STATUS_RANK[a.status] - STATUS_RANK[b.status]
  if (a.pinned !== b.pinned) return a.pinned ? -1 : 1

  if (a.status === 'completed') {
    return (b.completedAt ?? '').localeCompare(a.completedAt ?? '')
  }

  if (a.dueDate !== b.dueDate) {
    if (a.dueDate === null) return 1
    if (b.dueDate === null) return -1
    return compareIso(a.dueDate, b.dueDate)
  }

  return b.createdAt.localeCompare(a.createdAt)
}

/** 返回排序后的任务副本，绝不修改入参。 */
export function sortTasks(tasks: readonly Task[]): Task[] {
  return pipe([...tasks], A.sort(taskOrd))
}

/**
 * 兼容旧持久化数据：补齐 `priority` / `projectId` / `pinned`，非法优先级回退为 medium。
 */
export function normalizeTask(task: Task): Task {
  return {
    ...task,
    priority: (TASK_PRIORITIES as readonly string[]).includes(task.priority)
      ? task.priority
      : 'medium',
    projectId: typeof task.projectId === 'string' ? task.projectId : null,
    pinned: task.pinned === true,
  }
}

/** 该任务是否已到期且尚未完成（用于“今天”视图的逾期提示）。 */
export function isOverdue(task: Task, now: Date = new Date()): boolean {
  return (
    task.status !== 'completed' &&
    task.bucket !== 'pending' &&
    task.dueDate !== null &&
    compareIso(task.dueDate, todayIso(now)) < 0
  )
}
