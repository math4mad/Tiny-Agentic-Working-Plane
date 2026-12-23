/**
 * 主视图页：列表与详情，视图和选中项都由 URL 决定。
 */
import { useNavigate, useParams, useSearch } from '@tanstack/react-router'
import { QuickAdd } from '@/components/QuickAdd'
import { TaskDetail } from '@/components/TaskDetail'
import { TaskList } from '@/components/TaskList'
import { Button } from '@/components/ui/button'
import { todayIso } from '@/domain/date'
import { isViewId, tasksForView, VIEW_META } from '@/domain/views'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { todoActions } from '@/store/todoSlice'
import { selectAllTasks, selectSync } from '@/store/todoSelectors'

/**
 * 主视图页：标题 + 快速添加 + 任务列表；选中任务时右侧展开详情。
 *
 * 视图与选中项都来自 URL（`/$view?task=<id>`），任务数据来自 Redux。
 */
export function ViewPage() {
  const { view: rawView } = useParams({ from: '/$view' })
  const view = isViewId(rawView) ? rawView : 'inbox'
  const search = useSearch({ from: '/$view' })
  const navigate = useNavigate()
  const tasks = useAppSelector(selectAllTasks)
  const sync = useAppSelector(selectSync)
  const dispatch = useAppDispatch()

  const meta = VIEW_META[view]
  const visibleTasks = tasksForView(tasks, view, todayIso())
  const selectedTask = search.task ? tasks.find((task) => task.id === search.task) : undefined
  const isLoading = sync.status === 'idle' || sync.status === 'loading'
  const loadError = sync.status === 'error' ? sync.error : null
  const writeError = sync.status === 'error' ? null : sync.error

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

        {writeError !== null && (
          <div className="mx-4 mb-2 flex items-center gap-2 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-1.5 text-xs text-destructive">
            <span className="min-w-0 flex-1 truncate">写入失败：{writeError}</span>
            <Button
              variant="ghost"
              size="xs"
              className="text-destructive"
              onClick={() => dispatch(todoActions.errorCleared())}
            >
              关闭
            </Button>
          </div>
        )}

        {isLoading ? (
          <p className="px-7 py-6 text-sm text-muted-foreground">正在加载任务…</p>
        ) : loadError !== null ? (
          <p className="px-7 py-6 text-sm text-destructive">任务加载失败：{loadError}</p>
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
