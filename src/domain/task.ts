// FP: fp-ts (pipe, Ord, Array) - 任务视图归类与排序。
import { pipe } from 'fp-ts/function'
import * as A from 'fp-ts/Array'
import * as Ord from 'fp-ts/Ord'
import { compareIso, todayIso, type IsoDate } from './date'

/** 任务标识（服务端/本地生成的 UUID）。 */
export type TaskId = string

/** 任务生命周期状态：进行中或已完成（完成后进入日志 / Logbook）。 */
export type TaskStatus = 'open' | 'completed'

/** 任务的归属清单，对应 Things 的收件箱 / 今天 / 随时 / 某天。 */
export type TaskBucket = 'inbox' | 'today' | 'anytime' | 'someday'

/**
 * 任务（Task Card 的最小实现）。
 *
 * 设计要点：`bucket` 表达“用户把它放在哪里”，`dueDate` 表达“什么时候到期”，
 * 两者分开后，视图归类（见 `views.ts`）就是纯函数，便于后续接入 Agent 工作流。
 */
export interface Task {
  id: TaskId
  title: string
  notes: string
  bucket: TaskBucket
  status: TaskStatus
  dueDate: IsoDate | null
  tags: string[]
  createdAt: string
  completedAt: string | null
}

/** 新建任务时允许提交的字段（均为可选，缺省值由 `makeTask` 补齐）。 */
export interface TaskDraft {
  title: string
  notes?: string
  bucket?: TaskBucket
  dueDate?: IsoDate | null
  tags?: string[]
}

/** 局部更新任务的字段集合，未出现的字段保持不变。 */
export interface TaskPatch {
  title?: string
  notes?: string
  bucket?: TaskBucket
  status?: TaskStatus
  dueDate?: IsoDate | null
  tags?: string[]
}

/** 用草稿和当前时间构造一个完整任务；这是唯一允许创建 Task 字面量的地方。 */
export function makeTask(id: TaskId, draft: TaskDraft, now: Date = new Date()): Task {
  return {
    id,
    title: draft.title.trim(),
    notes: draft.notes?.trim() ?? '',
    bucket: draft.bucket ?? 'inbox',
    status: 'open',
    dueDate: draft.dueDate ?? null,
    tags: draft.tags ?? [],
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
  if (!patch.status || patch.status === task.status) return next
  return {
    ...next,
    completedAt: patch.status === 'completed' ? now.toISOString() : null,
  }
}

/** 把任意比较结果收敛为 fp-ts 的 Ordering（-1 / 0 / 1）。 */
const toOrdering = (value: number): -1 | 0 | 1 => (value < 0 ? -1 : value > 0 ? 1 : 0)

/** 任务的展示排序：未完成优先，其次按到期日升序（无日期靠后），最后按创建时间降序。 */
export const taskOrd: Ord.Ord<Task> = {
  equals: (a, b) => compareTaskOrder(a, b) === 0,
  compare: (a, b) => toOrdering(compareTaskOrder(a, b)),
}

/** 任务排序的核心比较函数。 */
function compareTaskOrder(a: Task, b: Task): number {
  if (a.status !== b.status) return a.status === 'open' ? -1 : 1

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

/** 该任务是否已到期且仍未完成（用于“今天”视图的逾期提示）。 */
export function isOverdue(task: Task, now: Date = new Date()): boolean {
  return task.status === 'open' && task.dueDate !== null && compareIso(task.dueDate, todayIso(now)) < 0
}
