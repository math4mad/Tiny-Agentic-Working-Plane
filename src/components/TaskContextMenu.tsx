/**
 * 任务右键菜单：与 Tiny-Todo 的任务卡右键菜单对齐。
 * 列表任务行、项目列表与看板卡片共用同一套菜单项与动作。
 */
import type { ReactNode } from 'react'
import {
  CheckCircle2,
  Circle,
  Copy,
  Link2,
  Pin,
  PinOff,
  Sparkles,
  Trash2,
} from 'lucide-react'
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from '@/components/ui/context-menu'
import type { Task } from '@/domain/task'
import { useTaskMenuActions } from '@/hooks/useTaskMenuActions'

/** 任务右键菜单属性。 */
export interface TaskContextMenuProps {
  /** 当前右键菜单所属的任务。 */
  task: Task
  /** 被右键触发的区域（任务行或看板卡片）。 */
  children: ReactNode
}

/** 用右键菜单包裹任务内容；菜单顺序与 Tiny-Todo 的 TaskRowMenu 一致。 */
export function TaskContextMenu({ task, children }: TaskContextMenuProps) {
  const actions = useTaskMenuActions(task)

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>{children}</ContextMenuTrigger>
      <ContextMenuContent className="w-60">
        <ContextMenuItem onSelect={actions.startPi}>
          <Sparkles />
          让 pi 开始做这张卡
        </ContextMenuItem>
        <ContextMenuItem onSelect={actions.toggleComplete}>
          {actions.done ? <Circle /> : <CheckCircle2 />}
          {actions.done ? '标记为未完成' : '标记为完成'}
        </ContextMenuItem>
        <ContextMenuItem onSelect={actions.togglePin}>
          {actions.pinned ? <PinOff /> : <Pin />}
          {actions.pinned ? '取消置顶' : '置顶'}
        </ContextMenuItem>
        <ContextMenuSeparator />
        <ContextMenuItem onSelect={actions.scheduleToday}>安排到今天</ContextMenuItem>
        <ContextMenuItem onSelect={actions.scheduleTomorrow}>安排到明天</ContextMenuItem>
        <ContextMenuItem onSelect={actions.scheduleSomeday}>移到“某天”</ContextMenuItem>
        <ContextMenuItem onSelect={actions.clearSchedule}>清除日期</ContextMenuItem>
        <ContextMenuSeparator />
        <ContextMenuItem onSelect={actions.copyMarkdownLink}>
          <Link2 />
          复制为链接（标题+链接）
        </ContextMenuItem>
        <ContextMenuItem onSelect={actions.copyUri}>
          <Copy />
          复制链接
        </ContextMenuItem>
        <ContextMenuSeparator />
        <ContextMenuItem variant="destructive" onSelect={actions.remove}>
          <Trash2 />
          删除
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  )
}
