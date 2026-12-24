// FP: fp-ts (pipe, Array, Eq) - 视图归类与视图元数据的纯函数实现。
import { pipe } from 'fp-ts/function'
import * as A from 'fp-ts/Array'
import { compareIso, type IsoDate } from './date'
import { sortTasks, type Task } from './task'

/** 侧栏视图标识，同时作为 URL 路径参数（`/today`、`/pending`、`/logbook`…）。 */
export type ViewId = 'inbox' | 'today' | 'upcoming' | 'anytime' | 'someday' | 'pending' | 'logbook'

/** 侧栏顺序即导航顺序。 */
export const VIEW_IDS = ['inbox', 'today', 'upcoming', 'anytime', 'someday', 'pending', 'logbook'] as const

/** 单个视图的展示元数据（标题、说明），与领域筛选规则一起构成视图定义。 */
export interface ViewMeta {
  id: ViewId
  label: string
  description: string
}

/** 全部视图的文案，供侧栏与页面标题复用。 */
export const VIEW_META: Record<ViewId, ViewMeta> = {
  inbox: { id: 'inbox', label: '收件箱', description: '尚未分类的念头与任务' },
  today: { id: 'today', label: '今天', description: '今天的计划与已逾期任务' },
  upcoming: { id: 'upcoming', label: '计划', description: '未来日期的任务' },
  anytime: { id: 'anytime', label: '随时', description: '有空就做的任务' },
  someday: { id: 'someday', label: '某天', description: '暂不安排时间的事情' },
  pending: { id: 'pending', label: 'Pending 暂缓', description: '提出了但现在不需要执行的任务' },
  logbook: { id: 'logbook', label: '日志', description: '已完成的任务' },
}

/** 类型守卫：URL 中的任意字符串是否可以当作视图。 */
export function isViewId(value: string): value is ViewId {
  return (VIEW_IDS as readonly string[]).includes(value)
}

/** 判断任务是否属于某个视图；`today` 以调用方传入的日期为准，便于测试。 */
export function matchesView(task: Task, view: ViewId, today: IsoDate): boolean {
  if (view === 'logbook') return task.status === 'completed'
  if (task.status === 'completed') return false
  if (view === 'pending') return task.bucket === 'pending'
  // Pending 是独立分类：即使旧数据仍带日期，也不让它出现在今天 / 计划等活跃视图。
  if (task.bucket === 'pending') return false

  switch (view) {
    case 'inbox':
      // 日期不会把任务移出收件箱：用户需要显式决定它的归属。
      return task.bucket === 'inbox'
    case 'today':
      return task.bucket === 'today' || (task.dueDate !== null && compareIso(task.dueDate, today) <= 0)
    case 'upcoming':
      return task.dueDate !== null && compareIso(task.dueDate, today) > 0
    case 'anytime':
      return task.bucket === 'anytime'
    case 'someday':
      return task.bucket === 'someday'
  }
}

/** 某视图下的任务集合（已筛选并排序）。 */
export function tasksForView(tasks: readonly Task[], view: ViewId, today: IsoDate): Task[] {
  return pipe(
    [...tasks],
    A.filter((task) => matchesView(task, view, today)),
    sortTasks,
  )
}

/** 侧栏徽标计数：收件箱、今天与日志三个视图需要数字。 */
export function viewCounts(tasks: readonly Task[], today: IsoDate): Record<ViewId, number> {
  return {
    inbox: tasksForView(tasks, 'inbox', today).length,
    today: tasksForView(tasks, 'today', today).length,
    upcoming: tasksForView(tasks, 'upcoming', today).length,
    anytime: tasksForView(tasks, 'anytime', today).length,
    someday: tasksForView(tasks, 'someday', today).length,
    pending: tasksForView(tasks, 'pending', today).length,
    logbook: tasksForView(tasks, 'logbook', today).length,
  }
}

/** 「计划」视图中的日期分组。 */
export interface TaskDateGroup {
  date: IsoDate | null
  tasks: Task[]
}

/**
 * 把任务按到期日分组，保持传入顺序（已排序）。
 * 无日期的任务单独成组并排在最后，避免分组键为空字符串。
 */
export function groupTasksByDueDate(tasks: readonly Task[]): TaskDateGroup[] {
  const dated = new Map<IsoDate, Task[]>()
  const undated: Task[] = []

  for (const task of tasks) {
    if (task.dueDate === null) {
      undated.push(task)
      continue
    }
    const bucket = dated.get(task.dueDate)
    if (bucket) bucket.push(task)
    else dated.set(task.dueDate, [task])
  }

  const groups: TaskDateGroup[] = [...dated.entries()]
    .sort(([a], [b]) => compareIso(a, b))
    .map(([date, groupTasks]) => ({ date, tasks: groupTasks }))

  if (undated.length > 0) groups.push({ date: null, tasks: undated })
  return groups
}
