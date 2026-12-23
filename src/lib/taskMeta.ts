/**
 * 任务卡的展示元数据：优先级与状态的中文文案和颜色。
 */
import type { TaskPriority, TaskStatus } from '@/domain/task'

/** 优先级展示配置。 */
export const PRIORITY_META: Record<
  TaskPriority,
  { label: string; dotClass: string; textClass: string }
> = {
  high: { label: '高优先级', dotClass: 'bg-destructive', textClass: 'text-destructive' },
  medium: { label: '中优先级', dotClass: 'bg-amber-500', textClass: 'text-amber-600' },
  low: { label: '低优先级', dotClass: 'bg-muted-foreground/45', textClass: 'text-muted-foreground' },
}

/** 状态展示配置（与看板三列一致）。 */
export const STATUS_META: Record<TaskStatus, { label: string; dotClass: string }> = {
  open: { label: '待办', dotClass: 'bg-muted-foreground/45' },
  in_progress: { label: '进行中', dotClass: 'bg-sky-500' },
  completed: { label: '已完成', dotClass: 'bg-emerald-500' },
}
