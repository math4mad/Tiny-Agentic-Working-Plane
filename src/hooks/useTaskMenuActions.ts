/**
 * 任务右键菜单与快捷操作共用的动作集合。
 *
 * 参照 Tiny-Todo 的 `useTaskRowActions`：菜单项只负责展示，动作在这里统一
 * 拼接任务字段映射与派发 Redux action。置顶、安排日期等写入都落到现有
 * `TaskPatch` 字段（`pinned` / `bucket` / `dueDate`），不新增持久化概念。
 */
import { addDays, todayIso } from '@/domain/date'
import type { Task, TaskPatch } from '@/domain/task'
import { taskMarkdownLink, taskUri, copyToClipboard } from '@/lib/taskLink'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { agentActions } from '@/store/agentSlice'
import { todoActions } from '@/store/todoSlice'
import { selectWorkspaceId } from '@/store/workspaceSelectors'

/** 任务菜单可执行的全部动作。 */
export interface TaskMenuActions {
  /** 任务是否已完成（决定显示“标记为未完成”还是“标记为完成”）。 */
  done: boolean
  /** 任务是否已置顶。 */
  pinned: boolean
  /** 在已完成与待办之间切换。 */
  toggleComplete: () => void
  /** 切换置顶状态。 */
  togglePin: () => void
  /** 让常驻 Agent（pi）开始处理这张任务卡。 */
  startPi: () => void
  /** 安排到今天：归属改为 today，并写入今天的到期日。 */
  scheduleToday: () => void
  /** 安排到明天：回到收件箱并写入明天的到期日。 */
  scheduleTomorrow: () => void
  /** 移到「某天」：归属改为 someday，清除到期日。 */
  scheduleSomeday: () => void
  /** 移到 Pending 暂缓：归属改为 pending，清除到期日。 */
  schedulePending: () => void
  /** 清除日期安排：回到收件箱，清除到期日。 */
  clearSchedule: () => void
  /** 复制 `[标题](任务 URI)` 形式的 Markdown 链接。 */
  copyMarkdownLink: () => void
  /** 复制任务 URI 原文。 */
  copyUri: () => void
  /** 删除任务。 */
  remove: () => void
}

/** 为「让 pi 开始做这张卡」拼出的首条消息草稿。 */
function buildPiStartPrompt(task: Task, workspaceId: string): string {
  const lines = [
    '请开始处理这个任务卡：',
    `标题：${task.title}`,
    `URI：${taskUri(workspaceId, task.id)}`,
  ]
  if (task.notes.trim().length > 0) lines.push(`备注：${task.notes.trim()}`)
  lines.push('请先读取任务卡详情，完成任务后用 record_submission 记录提交并更新任务状态。')
  return lines.join('\n')
}

/** 把任务字段动作与复制、删除、启动 pi 等副作用收敛成一个 hook。 */
export function useTaskMenuActions(task: Task): TaskMenuActions {
  const dispatch = useAppDispatch()
  const workspaceId = useAppSelector(selectWorkspaceId)
  const done = task.status !== 'open'

  const update = (patch: TaskPatch): void => {
    dispatch(todoActions.updateRequested({ id: task.id, patch }))
  }

  const toggleComplete = (): void => {
    update({ status: done ? 'open' : 'completed' })
  }

  const togglePin = (): void => {
    update({ pinned: !task.pinned })
  }

  const startPi = (): void => {
    update({ status: 'in_progress' })
    dispatch(agentActions.panelOpened())
    dispatch(agentActions.sendRequested({ text: buildPiStartPrompt(task, workspaceId) }))
  }

  const scheduleToday = (): void => {
    update({ bucket: 'today', dueDate: todayIso() })
  }

  const scheduleTomorrow = (): void => {
    update({ bucket: 'inbox', dueDate: addDays(todayIso(), 1) })
  }

  const scheduleSomeday = (): void => {
    update({ bucket: 'someday', dueDate: null })
  }

  const schedulePending = (): void => {
    update({ bucket: 'pending', dueDate: null })
  }

  const clearSchedule = (): void => {
    update({ bucket: 'inbox', dueDate: null })
  }

  const copyMarkdownLink = (): void => {
    void copyToClipboard(taskMarkdownLink(task, workspaceId))
  }

  const copyUri = (): void => {
    void copyToClipboard(taskUri(workspaceId, task.id))
  }

  const remove = (): void => {
    dispatch(todoActions.deleteRequested(task.id))
  }

  return {
    done,
    pinned: task.pinned,
    toggleComplete,
    togglePin,
    startPi,
    scheduleToday,
    scheduleTomorrow,
    scheduleSomeday,
    schedulePending,
    clearSchedule,
    copyMarkdownLink,
    copyUri,
    remove,
  }
}
