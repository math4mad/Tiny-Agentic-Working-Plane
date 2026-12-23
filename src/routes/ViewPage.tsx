/**
 * 主视图页：列表与详情，视图和选中项都由 URL 决定。
 */
import { useNavigate, useParams, useSearch } from '@tanstack/react-router'
import { QuickAdd } from '@/components/QuickAdd'
import { TaskDetail } from '@/components/TaskDetail'
import { TaskList } from '@/components/TaskList'
import { useTasks } from '@/hooks/useTasks'
import { todayIso } from '@/domain/date'
import { isViewId, tasksForView, VIEW_META } from '@/domain/views'

/**
 * 主视图页：标题 + 快速添加 + 任务列表；选中任务时右侧展开详情。
 *
 * 视图与选中项都来自 URL（`/$view?task=<id>`），因此刷新与前进后退可完整还原。
 */
export function ViewPage() {
  const { view: rawView } = useParams({ from: '/$view' })
  const view = isViewId(rawView) ? rawView : 'inbox'
  const search = useSearch({ from: '/$view' })
  const navigate = useNavigate()
  const { data: tasks = [], isPending, error } = useTasks()

  const meta = VIEW_META[view]
  const visibleTasks = tasksForView(tasks, view, todayIso())
  const selectedTask = search.task ? tasks.find((task) => task.id === search.task) : undefined

  const openTask = (id: string): void => {
    void navigate({ to: '/$view', params: { view }, search: { task: id } })
  }

  const closeTask = (): void => {
    void navigate({ to: '/$view', params: { view }, search: {} })
  }

  return (
    <div className="flex min-w-0 flex-1">
      <main className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-end justify-between px-7 pt-6 pb-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">{meta.label}</h1>
            <p className="mt-0.5 text-sm text-muted-foreground">{meta.description}</p>
          </div>
          <span className="pb-0.5 text-sm tabular-nums text-muted-foreground">
            {visibleTasks.length} 项
          </span>
        </header>

        {view !== 'logbook' && <QuickAdd view={view} />}

        {isPending ? (
          <p className="px-7 py-6 text-sm text-muted-foreground">正在加载任务…</p>
        ) : error !== null ? (
          <p className="px-7 py-6 text-sm text-destructive">任务加载失败：{error.message}</p>
        ) : (
          <TaskList
            view={view}
            tasks={visibleTasks}
            selectedTaskId={selectedTask?.id}
            onSelect={openTask}
          />
        )}
      </main>

      {selectedTask !== undefined && (
        <TaskDetail key={selectedTask.id} task={selectedTask} onClose={closeTask} />
      )}
    </div>
  )
}
