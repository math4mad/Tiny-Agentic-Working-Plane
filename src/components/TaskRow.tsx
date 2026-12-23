/**
 * 任务行：列表中的最小单元，负责展示与勾选，不直接访问数据层。
 */
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { formatDueDate } from '@/domain/date'
import { isOverdue, type Task } from '@/domain/task'
import { cn } from '@/lib/utils'

/** 任务行属性。 */
export interface TaskRowProps {
  task: Task
  selected: boolean
  onSelect: (id: string) => void
  onToggle: (task: Task, completed: boolean) => void
}

/** 单条任务行：勾选、标题、备注、标签与到期日。 */
export function TaskRow({ task, selected, onSelect, onToggle }: TaskRowProps) {
  const completed = task.status === 'completed'
  const overdue = isOverdue(task, new Date())

  return (
    <div
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      onClick={() => onSelect(task.id)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          onSelect(task.id)
        }
      }}
      className={cn(
        'group flex cursor-default items-start gap-3 rounded-lg px-3 py-2.5 transition-colors hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none',
        selected && 'bg-accent',
      )}
    >
      <Checkbox
        checked={completed}
        aria-label={completed ? `取消完成 ${task.title}` : `完成 ${task.title}`}
        className="mt-0.5"
        onClick={(event) => event.stopPropagation()}
        onCheckedChange={(checked) => onToggle(task, checked === true)}
      />

      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-3">
          <span
            className={cn(
              'truncate text-base leading-6',
              completed && 'text-muted-foreground line-through',
            )}
          >
            {task.title}
          </span>
          {task.dueDate !== null && (
            <span
              className={cn(
                'ml-auto shrink-0 text-xs tabular-nums',
                overdue ? 'text-destructive' : 'text-muted-foreground',
              )}
            >
              {formatDueDate(task.dueDate, new Date())}
            </span>
          )}
        </div>

        {task.notes.length > 0 && (
          <p className="mt-0.5 truncate text-sm text-muted-foreground">{task.notes}</p>
        )}

        {task.tags.length > 0 && (
          <div className="mt-1.5 flex flex-wrap gap-1">
            {task.tags.map((tag) => (
              <Badge key={tag} variant="secondary" className="text-[11px]">
                {tag}
              </Badge>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
