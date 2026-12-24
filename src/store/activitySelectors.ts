/**
 * 协作记录选择器：组件只读这里，不直接访问切片内部结构。
 */
import { EMPTY_ACTIVITY, type TaskActivity } from '@/domain/activity'
import type { RootState } from './index'
import type { ActivityStatus } from './activitySlice'

/** 某个任务的协作记录；未加载时返回共享的空集合。 */
export const selectActivity =
  (taskId: string) =>
  (state: RootState): TaskActivity =>
    state.activity.byTaskId[taskId] ?? EMPTY_ACTIVITY

/** 某个任务的加载状态。 */
export const selectActivityStatus =
  (taskId: string) =>
  (state: RootState): ActivityStatus =>
    state.activity.status[taskId] ?? 'idle'

/** 某个任务的最近一次错误。 */
export const selectActivityError =
  (taskId: string) =>
  (state: RootState): string | null =>
    state.activity.errors[taskId] ?? null
