/**
 * 项目列表页签：以 Tiny-Todo 的 List 视图为蓝本，
 * 顶部是居中的快速添加栏，下方按状态过滤并复用任务行展示项目内任务。
 */
import { useMemo, useState } from 'react'
import { ListTodo, Plus } from 'lucide-react'
import { QuickAdd } from '@/components/QuickAdd'
import { TaskRow } from '@/components/TaskRow'
import { ScrollArea } from '@/components/ui/scroll-area'
import { useT } from '@/i18n'
import { sortTasks, type Task, type TaskStatus } from '@/domain/task'
import { cn } from '@/lib/utils'
import { useAppDispatch } from '@/store/hooks'
import { todoActions } from '@/store/todoSlice'

/** 状态过滤器：全部或看板三列之一。 */
type StatusFilter = 'all' | TaskStatus

/** 过滤项定义。 */
const FILTERS: ReadonlyArray<{ id: StatusFilter; label: string }> = [
  { id: 'all', label: '全部' },
  { id: 'open', label: '待办' },
  { id: 'in_progress', label: '进行中' },
  { id: 'completed', label: '已完成' },
]

/** 项目列表页签属性。 */
export interface ProjectListPanelProps {
  projectId: string
  tasks: Task[]
  onOpen: (id: string) => void
  onSwitchBoard: () => void
}

/** 项目内任务列表：快速添加 + 状态筛选 + 任务行。 */
export function ProjectListPanel({
  projectId,
  tasks,
  onOpen,
  onSwitchBoard,
}: ProjectListPanelProps) {
  const dispatch = useAppDispatch()
  const { t, tText } = useT()
  const [filter, setFilter] = useState<StatusFilter>('all')

  const sorted = useMemo(() => sortTasks(tasks), [tasks])
  const visible = useMemo(
    () => (filter === 'all' ? sorted : sorted.filter((task) => task.status === filter)),
    [filter, sorted],
  )
  const counts = useMemo(() => {
    const result: Record<StatusFilter, number> = {
      all: tasks.length,
      open: 0,
      in_progress: 0,
      completed: 0,
    }
    for (const task of tasks) result[task.status] += 1
    return result
  }, [tasks])

  const toggle = (task: Task, completed: boolean): void => {
    dispatch(
      todoActions.updateRequested({
        id: task.id,
        patch: { status: completed ? 'completed' : 'open' },
      }),
    )
  }

  return (
    <section className="flex min-h-0 flex-1 flex-col overflow-hidden px-7 pb-4">
      <div className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col">
        <div className="shrink-0 pt-4 pb-3">
          <div className="rounded-2xl border border-border/80 bg-card p-1 shadow-sm">
            <QuickAdd projectId={projectId} />
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            {FILTERS.map((item) => {
              const active = filter === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setFilter(item.id)}
                  className={cn(
                    'inline-flex h-7 items-center gap-1 rounded-full border px-2.5 text-[11.5px] transition-colors',
                    active
                      ? 'border-primary/30 bg-primary/10 font-medium text-primary'
                      : 'border-border/70 bg-card/60 text-muted-foreground hover:bg-accent hover:text-foreground',
                  )}
                >
                  {tText(item.label)}
                  <span className="text-[10px] tabular-nums opacity-70">{counts[item.id]}</span>
                </button>
              )
            })}
            <span className="ml-auto text-[11px] text-muted-foreground/70 tabular-nums">
              {t('共 {{n}} 项', { n: visible.length })}
            </span>
          </div>
        </div>

        {tasks.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 pb-16 text-center">
            <div className="flex size-12 items-center justify-center rounded-2xl bg-muted/70 text-muted-foreground">
              <ListTodo className="size-5" />
            </div>
            <p className="text-[14px] font-semibold">{t('这个项目还没有任务')}</p>
            <p className="text-[12px] text-muted-foreground">
              {t('在上方输入标题即可添加第一条待办。')}
            </p>
            <button
              type="button"
              onClick={onSwitchBoard}
              className="mt-1 inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary px-3 text-[12px] font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
            >
              <Plus className="size-3.5" />
              {t('去 Board 看板')}
            </button>
          </div>
        ) : visible.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-1.5 pb-16 text-center">
            <p className="text-[13px] font-medium">{t('没有符合条件的任务')}</p>
            <p className="text-[11.5px] text-muted-foreground">
              {t('切换上方筛选查看其他状态。')}
            </p>
          </div>
        ) : (
          <ScrollArea className="min-h-0 flex-1">
            <div className="rounded-2xl border border-border/70 bg-card/80 p-1.5 shadow-xs">
              <div className="flex flex-col">
                {visible.map((task) => (
                  <TaskRow
                    key={task.id}
                    task={task}
                    selected={false}
                    onSelect={onOpen}
                    onToggle={toggle}
                  />
                ))}
              </div>
            </div>
          </ScrollArea>
        )}
      </div>
    </section>
  )
}
