/**
 * 任务详情的优先级字段：触发器和选项都用彩色 Flag 区分高 / 中 / 低优先级。
 */
import { Check, ChevronDown, Flag } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { TASK_PRIORITIES, type TaskPriority } from '@/domain/task'
import { useT } from '@/i18n'
import { PRIORITY_META } from '@/lib/taskMeta'
import { cn } from '@/lib/utils'

/** 优先级字段属性。 */
export interface TaskPriorityFieldProps {
  /** 当前优先级。 */
  value: TaskPriority
  /** 选择新的优先级。 */
  onChange: (value: TaskPriority) => void
}

/** 彩色优先级 Flag：颜色与 Tiny-Todo 的 PRIORITY_COLORS 一致。 */
export function PriorityFlagIcon({
  priority,
  className,
}: {
  priority: TaskPriority
  className?: string
}) {
  const meta = PRIORITY_META[priority]
  return (
    <Flag
      aria-hidden="true"
      className={cn('size-3.5 shrink-0', className)}
      style={{ color: meta.color, fill: meta.color }}
      strokeWidth={2.4}
    />
  )
}

/** 优先级选择器：触发器显示彩色 Flag 与标签，选项带颜色区分和选中勾。 */
export function TaskPriorityField({ value, onChange }: TaskPriorityFieldProps) {
  const { t, tText } = useT()
  const current = PRIORITY_META[value]

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={t('优先级')}
          className="flex h-8 min-w-0 flex-1 items-center justify-end gap-1 rounded-md px-1 text-[12.5px] text-foreground/90 transition-colors hover:bg-accent/60 hover:text-foreground"
        >
          <span className="flex items-center gap-1.5">
            <PriorityFlagIcon priority={value} />
            <span className={cn('font-medium', current.textClass)}>{tText(current.label)}</span>
          </span>
          <ChevronDown className="size-3.5 text-muted-foreground/60" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuLabel>{t('优先级')}</DropdownMenuLabel>
        {TASK_PRIORITIES.map((priority) => {
          const meta = PRIORITY_META[priority]
          const active = priority === value
          return (
            <DropdownMenuItem
              key={priority}
              onSelect={() => onChange(priority)}
              className="gap-2"
            >
              <PriorityFlagIcon priority={priority} />
              <span className={cn('min-w-0 flex-1', meta.textClass)}>
                {tText(meta.label)}
              </span>
              {active && <Check className="ml-auto size-3.5 shrink-0 text-primary" />}
            </DropdownMenuItem>
          )
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
