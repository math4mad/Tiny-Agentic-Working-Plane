/**
 * 任务列表：按视图展示任务，并统一处理完成状态写回。
 */
import { ScrollArea } from '@/components/ui/scroll-area'
import { TaskRow } from '@/components/TaskRow'
import { useT } from '@/i18n'
import { formatDueDate } from '@/domain/date'
import type { Task } from '@/domain/task'
import { groupTasksByDueDate, VIEW_META, type ViewId } from '@/domain/views'
import { useAppDispatch } from '@/store/hooks'
import { todoActions } from '@/store/todoSlice'

/** 任务列表属性。 */
export interface TaskListProps {
  view: ViewId
  tasks: Task[]
  selectedTaskId?: string
  onSelect: (id: string) => void
}

/** 主视图的任务列表；「计划」视图按到期日分组展示。 */
export function TaskList({ view, tasks, selectedTaskId, onSelect }: TaskListProps) {
  const { lang, t, tText } = useT()
  const dispatch = useAppDispatch()

  const toggle = (task: Task, completed: boolean): void => {
    dispatch(
      todoActions.updateRequested({
        id: task.id,
        patch: { status: completed ? 'completed' : 'open' },
      }),
    )
  }

  if (tasks.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-1.5 pb-16 text-center">
        <p className="text-[13px] text-muted-foreground">{tText(VIEW_META[view].description)}</p>
        <p className="text-[12px] text-muted-foreground/60">{t('这里还没有任务')}</p>
      </div>
    )
  }

  const groups = view === 'upcoming' ? groupTasksByDueDate(tasks) : [{ date: null, tasks }]

  return (
    <ScrollArea className="min-h-0 flex-1">
      <div className="flex flex-col gap-4 py-1">
        {groups.map((group) => (
          <section key={group.date ?? 'all'}>
            {view === 'upcoming' && group.date !== null && (
              <h2 className="px-3 pb-1 text-[11px] font-medium tracking-[0.04em] text-muted-foreground/80">
                {formatDueDate(group.date, new Date(), lang)}
              </h2>
            )}
            <div className="flex flex-col">
              {group.tasks.map((task) => (
                <TaskRow
                  key={task.id}
                  task={task}
                  selected={task.id === selectedTaskId}
                  onSelect={onSelect}
                  onToggle={toggle}
                />
              ))}
            </div>
          </section>
        ))}
      </div>
    </ScrollArea>
  )
}
