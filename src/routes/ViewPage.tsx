/**
 * 主视图页：列表与详情，视图和选中项都由 URL 决定。
 */
import { useNavigate, useParams, useSearch } from '@tanstack/react-router'
import { X } from 'lucide-react'
import { QuickAdd } from '@/components/QuickAdd'
import { TaskDetail } from '@/components/TaskDetail'
import { TaskList } from '@/components/TaskList'
import { VIEW_ICON_CLASS, VIEW_ICONS } from '@/components/Sidebar'
import { Button } from '@/components/ui/button'
import { useT } from '@/i18n'
import { todayIso } from '@/domain/date'
import { tagMeta } from '@/domain/tags'
import { isViewId, tasksForView, VIEW_META } from '@/domain/views'
import { cn } from '@/lib/utils'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { todoActions } from '@/store/todoSlice'
import { selectAllTasks, selectSync } from '@/store/todoSelectors'

/**
 * 主视图页：标题 + 快速添加 + 任务列表；选中任务时右侧展开详情。
 *
 * 视图与选中项都来自 URL（`/$view?task=<id>`），任务数据来自 Redux。
 */
export function ViewPage() {
  const { t, tText } = useT()
  const { view: rawView } = useParams({ from: '/$view' })
  const view = isViewId(rawView) ? rawView : 'inbox'
  const search = useSearch({ from: '/$view' })
  const navigate = useNavigate()
  const tasks = useAppSelector(selectAllTasks)
  const sync = useAppSelector(selectSync)
  const dispatch = useAppDispatch()

  const meta = VIEW_META[view]
  const ViewIcon = VIEW_ICONS[view]
  const tag = search.tag ?? null
  const viewTasks = tasksForView(tasks, view, todayIso())
  const visibleTasks =
    tag === null
      ? viewTasks
      : viewTasks.filter((task) => task.tags.some((item) => item.toLowerCase() === tag.toLowerCase()))
  const selectedTask = search.task ? tasks.find((task) => task.id === search.task) : undefined
  const isLoading = sync.status === 'idle' || sync.status === 'loading'
  const loadError = sync.status === 'error' ? sync.error : null
  const writeError = sync.status === 'error' ? null : sync.error
  const tagInfo = tag === null ? null : tagMeta(tag)

  const openTask = (id: string): void => {
    void navigate({ to: '/$view', params: { view }, search: { task: id, tag: search.tag } })
  }

  const closeTask = (): void => {
    void navigate({ to: '/$view', params: { view }, search: { tag: search.tag } })
  }

  const clearTag = (): void => {
    void navigate({ to: '/$view', params: { view }, search: { task: search.task } })
  }

  return (
    <div className="flex min-w-0 flex-1">
      <main className="flex min-w-0 flex-1 flex-col">
        <div className="mx-auto flex min-h-0 w-full max-w-180 flex-1 flex-col px-7">
          <header className="flex items-end justify-between pt-10 pb-1">
            <div className="flex items-center gap-2">
              <ViewIcon
                className={cn('size-5 shrink-0', VIEW_ICON_CLASS[view])}
                strokeWidth={2.3}
              />
              <h1 className="text-[22px] leading-7 font-semibold tracking-[-0.01em]">
                {tText(meta.label)}
              </h1>
            </div>
            <span className="pb-0.5 text-[12px] text-muted-foreground tabular-nums">
              {t('{{n}} 项', { n: visibleTasks.length })}
            </span>
          </header>
          <p className="pt-0.5 pb-5 text-[12.5px] text-muted-foreground">
            {tText(meta.description)}
          </p>

          {tag !== null && (
            <div className="mb-3 flex items-center gap-1.5">
              <button
                type="button"
                onClick={clearTag}
                className="flex items-center gap-1.5 rounded-full border border-border/80 bg-muted/40 py-0.5 pr-1.5 pl-2 text-[11px] text-foreground/85 transition-colors hover:bg-accent"
              >
                {tagInfo !== null && <span className="text-[10px]">{tagInfo.emoji}</span>}
                <span>{tag}</span>
                <X className="size-3 text-muted-foreground" />
              </button>
              <span className="text-[11px] text-muted-foreground/70">{t('按标签过滤')}</span>
            </div>
          )}

          {view !== 'logbook' && <QuickAdd view={view} />}

          {writeError !== null && (
            <div className="mb-3 flex items-center gap-2 rounded-lg border border-destructive/25 bg-destructive/5 px-3 py-1.5 text-xs text-destructive">
              <span className="min-w-0 flex-1 truncate">
                {t('写入失败：{{error}}', { error: writeError })}
              </span>
              <Button
                variant="ghost"
                size="xs"
                className="text-destructive"
                onClick={() => dispatch(todoActions.errorCleared())}
              >
                {t('关闭')}
              </Button>
            </div>
          )}

          {isLoading ? (
            <p className="px-1 py-6 text-[13px] text-muted-foreground">{t('正在加载任务…')}</p>
          ) : loadError !== null ? (
            <p className="px-1 py-6 text-[13px] text-destructive">
              {t('任务加载失败：{{error}}', { error: loadError })}
            </p>
          ) : (
            <TaskList
              view={view}
              tasks={visibleTasks}
              selectedTaskId={selectedTask?.id}
              onSelect={openTask}
            />
          )}
        </div>
      </main>

      {selectedTask !== undefined && (
        <TaskDetail key={selectedTask.id} task={selectedTask} onClose={closeTask} />
      )}
    </div>
  )
}
