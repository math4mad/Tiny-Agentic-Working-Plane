/**
 * 任务卡的展示元数据：优先级与状态的中文文案和颜色。
 */
import type { TaskPriority, TaskStatus } from '@/domain/task'

/** 优先级展示配置（颜色与 Tiny-Todo 的 PRIORITY_COLORS 对齐：低=蓝、中=橙、高=红）。 */
export const PRIORITY_META: Record<
  TaskPriority,
  { label: string; textClass: string; color: string }
> = {
  high: {
    label: '高优先级',
    textClass: 'text-[#ff453a]',
    color: '#ff453a',
  },
  medium: {
    label: '中优先级',
    textClass: 'text-[#ff9f0a]',
    color: '#ff9f0a',
  },
  low: {
    label: '低优先级',
    textClass: 'text-[#0a84ff]',
    color: '#0a84ff',
  },
}

/** 状态展示配置（与看板三列一致）。 */
export const STATUS_META: Record<TaskStatus, { label: string; dotClass: string }> = {
  open: { label: '待办', dotClass: 'bg-muted-foreground/45' },
  in_progress: { label: '进行中', dotClass: 'bg-sky-500' },
  completed: { label: '已完成', dotClass: 'bg-emerald-500' },
}
