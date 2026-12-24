/**
 * 项目主页：摘要指标 + 页签（总览 / Chat / 看板 / 列表 / TimeLine / Stage / Git Tree / Research）。
 */
import { useState, type DragEvent, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearch } from '@tanstack/react-router'
import { AnimatePresence, motion } from 'motion/react'
import * as E from 'fp-ts/Either'
import {
  ArrowLeft,
  CalendarDays,
  FileText,
  Flag,
  GitCommitHorizontal,
  LayoutDashboard,
  Link2,
  List,
  MessageSquare,
  MoreHorizontal,
  Pin,
  Plus,
  ScrollText,
  SquareKanban,
  type LucideIcon,
} from 'lucide-react'
import { TaskContextMenu } from '@/components/TaskContextMenu'
import { TaskDetail } from '@/components/TaskDetail'
import { GitTreePanel } from '@/components/project/GitTreePanel'
import { ProjectChatPanel } from '@/components/project/ProjectChatPanel'
import { ProjectListPanel } from '@/components/project/ProjectListPanel'
import { ReadmePanel, TimelinePanel } from '@/components/project/ProjectPanels'
import { ResearchPanel } from '@/components/project/ResearchPanel'
import { StagePanel } from '@/components/project/StagePanel'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { useT } from '@/i18n'
import { formatDueDate } from '@/domain/date'
import { parseQuickAdd } from '@/domain/quickAdd'
import { tagMeta } from '@/domain/tags'
import { isOverdue, type Task, type TaskStatus } from '@/domain/task'
import { validateTaskDraft } from '@/domain/validation'
import { groupTasksByStatus, summarizeProject, tasksForProject } from '@/domain/workspace'
import { PRIORITY_META, STATUS_META } from '@/lib/taskMeta'
import { copyToClipboard, taskMarkdownLink } from '@/lib/taskLink'
import { cn } from '@/lib/utils'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { todoActions } from '@/store/todoSlice'
import { selectAllTasks } from '@/store/todoSelectors'
import {
  selectAreaById,
  selectProjectById,
  selectWorkspaceId,
} from '@/store/workspaceSelectors'

/** 看板列定义。 */
const COLUMNS: Array<{ status: TaskStatus; label: string }> = [
  { status: 'open', label: '待办' },
  { status: 'in_progress', label: '进行中' },
  { status: 'completed', label: '已完成' },
]

/** 项目视图页签；样式与 Tiny-Todo 的页签栏一致，带图标与下划线高亮。 */
const TABS: ReadonlyArray<{ id: string; label: string; icon: LucideIcon }> = [
  { id: 'overview', label: 'Overview 项目总览', icon: LayoutDashboard },
  { id: 'chat', label: 'Chat 对话', icon: MessageSquare },
  { id: 'board', label: 'Board 看板', icon: SquareKanban },
  { id: 'list', label: 'List 列表', icon: List },
  { id: 'timeline', label: 'TimeLine', icon: ScrollText },
  { id: 'stage', label: 'Stage 阶段总结', icon: ScrollText },
  { id: 'git', label: 'Git Tree', icon: GitCommitHorizontal },
  { id: 'research', label: 'Research 调研文档', icon: FileText },
]

/** 页签 id。 */
type TabId =
  | 'overview'
  | 'chat'
  | 'board'
  | 'list'
  | 'timeline'
  | 'stage'
  | 'git'
  | 'research'

/** 已完成列默认只渲染最近的 20 张卡片，避免大量完成项拖慢看板。 */
const DONE_PREVIEW = 20

/** 页签下划线与卡片布局的弹簧参数（参照 Tiny-Todo）。 */
const TAB_SPRING = { type: 'spring', stiffness: 520, damping: 38 } as const

/** 把 URL 里的 tab 参数收敛到合法值。 */
function toTabId(raw: string | undefined): TabId {
  return TABS.some((tab) => tab.id === raw) ? (raw as TabId) : 'overview'
}

/** 看板卡片：勾选完成、右键菜单、拖拽换列，视觉参照 Tiny-Todo 的任务行。 */
function KanbanCard({
  task,
  dragging,
  onOpen,
  onMove,
  onToggle,
  onDragStart,
  onDragEnd,
}: {
  task: Task
  dragging: boolean
  onOpen: (id: string) => void
  onMove: (task: Task, status: TaskStatus) => void
  onToggle: (task: Task, completed: boolean) => void
  onDragStart: (task: Task, event: DragEvent<HTMLDivElement>) => void
  onDragEnd: () => void
}) {
  const { lang, t, tText } = useT()
  const priority = PRIORITY_META[task.priority]
  const overdue = isOverdue(task)
  const done = task.status === 'completed'
  const workspaceId = useAppSelector(selectWorkspaceId)

  return (
    <TaskContextMenu task={task}>
      <div
        role="button"
        tabIndex={0}
        draggable
        onDragStart={(event) => onDragStart(task, event)}
        onDragEnd={onDragEnd}
        onClick={() => onOpen(task.id)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            onOpen(task.id)
          }
        }}
        className="cursor-grab rounded-xl active:cursor-grabbing focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none"
      >
        <motion.div
          layout="position"
          initial={{ opacity: 0, y: 5 }}
          animate={{ opacity: dragging ? 0.45 : 1, y: 0 }}
          exit={{ opacity: 0, x: -6, transition: { duration: 0.12 } }}
          transition={{
            duration: 0.18,
            layout: { type: 'spring', stiffness: 500, damping: 40 },
          }}
          className="group/card flex items-start gap-2 rounded-xl border border-border/70 bg-card p-2.5 transition-all hover:border-border hover:shadow-sm"
        >
          <Checkbox
            checked={done}
            aria-label={
              done
                ? t('取消完成 {{title}}', { title: task.title })
                : t('完成 {{title}}', { title: task.title })
            }
            className="mt-0.5 size-4 shrink-0 rounded-full border-[1.5px] border-input/80 shadow-none"
            onClick={(event) => event.stopPropagation()}
            onCheckedChange={(checked) => onToggle(task, checked === true)}
          />

          <div className="min-w-0 flex-1">
            <div className="flex items-start gap-1">
              {task.pinned && (
                <Pin
                  aria-label={t('已置顶')}
                  className="mt-0.75 size-3 shrink-0 fill-primary/20 text-primary"
                />
              )}
              <Flag
                aria-label={tText(priority.label)}
                className={cn(
                  'mt-0.75 size-3 shrink-0',
                  task.priority === 'high'
                    ? 'text-destructive'
                    : task.priority === 'medium'
                      ? 'text-amber-500'
                      : 'text-muted-foreground/45',
                )}
                strokeWidth={2.4}
                fill="currentColor"
              />
              <p
                className={cn(
                  'line-clamp-3 min-w-0 flex-1 text-[13px] leading-5',
                  done && 'text-muted-foreground line-through decoration-1',
                )}
              >
                {task.title}
              </p>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={t('移动 {{title}}', { title: task.title })}
                    className="-mt-1 -mr-1 size-6 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover/card:opacity-100 focus-visible:opacity-100"
                    onClick={(event) => event.stopPropagation()}
                  >
                    <MoreHorizontal className="size-3.5" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-40">
                  <DropdownMenuItem onSelect={() => onToggle(task, !done)}>
                    {done ? t('取消完成') : t('标记完成')}
                  </DropdownMenuItem>
                  <DropdownMenuLabel>{t('移动到')}</DropdownMenuLabel>
                  {COLUMNS.map((column) => (
                    <DropdownMenuItem
                      key={column.status}
                      disabled={column.status === task.status}
                      onSelect={() => onMove(task, column.status)}
                    >
                      {tText(column.label)}
                    </DropdownMenuItem>
                  ))}
                  <DropdownMenuItem
                    onSelect={() => {
                      void copyToClipboard(taskMarkdownLink(task, workspaceId))
                    }}
                  >
                    <Link2 className="mr-1.5 size-3.5" />
                    {t('复制 Markdown 链接')}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 pl-4 text-[10.5px] text-muted-foreground">
              {task.dueDate !== null && (
                <span
                  className={cn(
                    'inline-flex items-center gap-0.5 rounded px-1 py-px',
                    overdue ? 'bg-destructive/8 text-destructive' : 'bg-muted/60',
                  )}
                >
                  <CalendarDays className="size-3" />
                  {formatDueDate(task.dueDate, new Date(), lang)}
                </span>
              )}
              {task.tags.slice(0, 2).map((tag) => {
                const meta = tagMeta(tag)
                return (
                  <Badge
                    key={tag}
                    variant="outline"
                    className="h-4.25 rounded-md border-border/80 px-1.5 text-[10px] font-normal text-muted-foreground"
                  >
                    {meta !== null ? `${meta.emoji} ${tag}` : tag}
                  </Badge>
                )
              })}
            </div>
          </div>
        </motion.div>
      </div>
    </TaskContextMenu>
  )
}

/** 看板「待办」列内联添加任务。 */
function ColumnAdd({ projectId }: { projectId: string }) {
  const [value, setValue] = useState('')
  const [error, setError] = useState<string | null>(null)
  const dispatch = useAppDispatch()
  const { lang, t, tText } = useT()
  const parsed = parseQuickAdd(value)
  const dueDate = parsed.dueDate

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    const title = parsed.title.trim()
    if (title.length === 0) {
      setError(t('请输入任务标题'))
      return
    }

    const validated = validateTaskDraft({ title, bucket: 'inbox', projectId, dueDate })
    if (E.isLeft(validated)) {
      setError(tText(validated.left[0].message))
      return
    }

    setError(null)
    dispatch(todoActions.createRequested(validated.right))
    setValue('')
  }

  return (
    <form onSubmit={handleSubmit} className="mb-1">
      <div className="flex h-8 items-center gap-1.5 rounded-md px-1.5 text-muted-foreground/70 transition-colors hover:bg-accent/60 focus-within:bg-accent/60">
        <Plus className="size-3.5 shrink-0" />
        <Input
          value={value}
          onChange={(event) => {
            setValue(event.target.value)
            if (error !== null) setError(null)
          }}
          placeholder={t('添加任务')}
          aria-label={t('在待办中添加任务')}
          className="h-7 flex-1 border-0 bg-transparent px-0 text-[12.5px] shadow-none focus-visible:border-0 focus-visible:ring-0 dark:bg-transparent"
          autoComplete="off"
        />
        {dueDate !== null && (
          <span className="shrink-0 text-[10px] text-primary">
            {formatDueDate(dueDate, new Date(), lang)}
          </span>
        )}
      </div>
      {error !== null && <p className="px-1.5 text-[10.5px] text-destructive">{error}</p>}
    </form>
  )
}

/** 项目进度圆环：与 Things 的项目标题图标一致。 */
function ProgressRing({ value }: { value: number }) {
  const radius = 9
  const circumference = 2 * Math.PI * radius
  const clamped = Math.min(1, Math.max(0, value))
  return (
    <svg viewBox="0 0 24 24" className="size-5.5 shrink-0 -rotate-90 text-primary" aria-hidden="true">
      <circle
        cx="12"
        cy="12"
        r={radius}
        fill="none"
        stroke="currentColor"
        strokeOpacity={0.18}
        strokeWidth={2.5}
      />
      <circle
        cx="12"
        cy="12"
        r={radius}
        fill="none"
        stroke="currentColor"
        strokeWidth={2.5}
        strokeDasharray={circumference}
        strokeDashoffset={circumference * (1 - clamped)}
        strokeLinecap="round"
        className="text-primary"
      />
    </svg>
  )
}

/** 摘要指标：数字在前、标签在后的一行文本。 */
function Stat({ label, value, accent }: { label: string; value: number; accent?: string }) {
  return (
    <span className="flex items-baseline gap-1">
      <span
        className={cn('text-[13.5px] font-semibold tabular-nums', accent ?? 'text-foreground')}
      >
        {value}
      </span>
      {label}
    </span>
  )
}

/** 项目主页：指标 + 标签 + 看板 + 任务详情。 */
export function ProjectPage() {
  const { t, tText } = useT()
  const { projectId } = useParams({ from: '/projects/$projectId' })
  const search = useSearch({ from: '/projects/$projectId' })
  const navigate = useNavigate()
  const dispatch = useAppDispatch()
  const project = useAppSelector(selectProjectById(projectId))
  const area = useAppSelector(selectAreaById(project?.areaId ?? null))
  const tasks = useAppSelector(selectAllTasks)
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const [overStatus, setOverStatus] = useState<TaskStatus | null>(null)
  const [doneExpanded, setDoneExpanded] = useState(false)

  if (!project) {
    return (
      <main className="flex flex-1 flex-col items-center justify-center gap-3">
        <p className="text-sm text-muted-foreground">{t('项目不存在或已被删除')}</p>
        <Button asChild variant="outline">
          <Link to="/$view" params={{ view: 'today' }} search={{}}>
            {t('返回今天')}
          </Link>
        </Button>
      </main>
    )
  }

  const projectTasks = tasksForProject(tasks, projectId)
  const summary = summarizeProject(projectTasks)
  const groups = groupTasksByStatus(projectTasks)
  const selectedTask = search.task ? tasks.find((task) => task.id === search.task) : undefined
  const tab = toTabId(search.tab)

  const openTask = (id: string): void => {
    void navigate({
      to: '/projects/$projectId',
      params: { projectId },
      search: { task: id, tab: search.tab },
    })
  }

  const closeTask = (): void => {
    void navigate({
      to: '/projects/$projectId',
      params: { projectId },
      search: { tab: search.tab },
    })
  }

  const switchTab = (next: TabId): void => {
    void navigate({
      to: '/projects/$projectId',
      params: { projectId },
      search: next === 'overview' ? {} : { tab: next },
    })
  }

  const moveTask = (task: Task, status: TaskStatus): void => {
    dispatch(todoActions.updateRequested({ id: task.id, patch: { status } }))
  }

  const toggleTask = (task: Task, completed: boolean): void => {
    dispatch(
      todoActions.updateRequested({
        id: task.id,
        patch: { status: completed ? 'completed' : 'open' },
      }),
    )
  }

  const startDrag = (task: Task, event: DragEvent<HTMLDivElement>): void => {
    event.dataTransfer.setData('text/task-id', task.id)
    event.dataTransfer.effectAllowed = 'copyMove'
    setDraggingId(task.id)
  }

  const endDrag = (): void => {
    setDraggingId(null)
    setOverStatus(null)
  }

  const dropOnColumn = (status: TaskStatus, event: DragEvent<HTMLDivElement>): void => {
    event.preventDefault()
    const id = event.dataTransfer.getData('text/task-id') || draggingId
    setDraggingId(null)
    setOverStatus(null)
    if (id === null || id.length === 0) return
    const dragged = tasks.find((task) => task.id === id)
    if (dragged !== undefined && dragged.status !== status) moveTask(dragged, status)
  }

  return (
    <div className="flex min-w-0 flex-1">
      <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="px-7 pt-3 pb-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <Link
              to="/$view"
              params={{ view: 'today' }}
              search={{}}
              className="inline-flex h-6 shrink-0 items-center gap-1 rounded-md px-1.5 text-[11px] text-muted-foreground/80 transition-colors hover:bg-accent/60 hover:text-foreground"
            >
              <ArrowLeft className="size-3" />
              {t('返回今天')}
            </Link>
            <span className="h-3.5 w-px shrink-0 bg-border/80" aria-hidden="true" />
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <ProgressRing value={summary.total === 0 ? 0 : summary.done / summary.total} />
              <h1 className="truncate text-[20px] font-semibold tracking-[-0.01em]">
                {project.name}
              </h1>
              <p className="min-w-0 flex-1 truncate text-[12px] text-muted-foreground">
                {area?.name ?? t('未分组')}
                {project.description.length > 0 && ` · ${project.description}`}
              </p>
            </div>
            <span className="shrink-0 text-[11.5px] text-muted-foreground tabular-nums">
              {t('{{n}} 项任务', { n: summary.total })}
            </span>
          </div>

          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-muted-foreground">
            <div className="flex items-center gap-4">
              <Stat label={t('待办')} value={summary.todo} />
              <Stat label={t('进行中')} value={summary.inProgress} accent="text-sky-600" />
              <Stat label={t('已完成')} value={summary.done} accent="text-emerald-600" />
              <Stat
                label={t('逾期 / 高优')}
                value={summary.overdue + summary.highPriority}
                accent={summary.overdue > 0 ? 'text-destructive' : undefined}
              />
            </div>
            {summary.tags.length > 0 && (
              <div className="flex flex-wrap items-center gap-1">
                <span className="mr-1 h-3 w-px bg-border/70" aria-hidden="true" />
                {summary.tags.map(({ tag, count }) => (
                  <Badge
                    key={tag}
                    variant="outline"
                    className="h-4.5 rounded-md border-border/80 px-1.5 text-[10.5px] font-normal text-muted-foreground"
                  >
                    {tag}
                    <span className="ml-0.5 text-muted-foreground/60">{count}</span>
                  </Badge>
                ))}
              </div>
            )}
          </div>
        </header>

        <div className="flex flex-wrap items-center gap-0.5 border-b border-border/70 px-5 pb-0">
          {TABS.map((item) => {
            const Icon = item.icon
            const active = tab === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => switchTab(item.id as TabId)}
                className={cn(
                  'relative inline-flex h-8 items-center gap-1.5 px-2.5 text-[12px] transition-colors',
                  active ? 'font-medium text-foreground' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <Icon
                  className={cn('size-3.5 shrink-0', active ? 'text-primary' : 'opacity-70')}
                  strokeWidth={2.1}
                />
                {tText(item.label)}
                {active && (
                  <motion.span
                    layoutId="project-tab-underline"
                    className="absolute inset-x-2.5 -bottom-px h-[2px] rounded-full bg-primary"
                    transition={TAB_SPRING}
                  />
                )}
              </button>
            )
          })}
        </div>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={tab}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -2 }}
            transition={{ duration: 0.14, ease: [0.25, 0.1, 0.25, 1] }}
            className="flex min-h-0 flex-1 flex-col"
          >
            {tab === 'overview' ? (
              <ReadmePanel />
            ) : tab === 'chat' ? (
              <ProjectChatPanel
                project={project}
                areaName={area?.name ?? t('未分组')}
                tasks={projectTasks}
                onSwitchBoard={() => switchTab('board')}
              />
            ) : tab === 'timeline' ? (
              <TimelinePanel />
            ) : tab === 'stage' ? (
              <StagePanel />
            ) : tab === 'git' ? (
              <GitTreePanel />
            ) : tab === 'research' ? (
              <ResearchPanel />
            ) : tab === 'list' ? (
              <ProjectListPanel
                projectId={projectId}
                tasks={projectTasks}
                onOpen={openTask}
                onSwitchBoard={() => switchTab('board')}
              />
            ) : (
              <section className="mt-2 min-h-0 flex-1 overflow-x-auto px-5 pb-4">
                <div className="flex h-full gap-4">
                  {COLUMNS.map((column) => {
                    const columnTasks = groups[column.status]
                    const capped =
                      column.status === 'completed' &&
                      !doneExpanded &&
                      columnTasks.length > DONE_PREVIEW
                    const cards = capped ? columnTasks.slice(0, DONE_PREVIEW) : columnTasks
                    return (
                      <div
                        key={column.status}
                        onDragOver={(event) => {
                          event.preventDefault()
                          setOverStatus(column.status)
                        }}
                        onDragLeave={(event) => {
                          if (!event.currentTarget.contains(event.relatedTarget as Node)) {
                            setOverStatus(null)
                          }
                        }}
                        onDrop={(event) => dropOnColumn(column.status, event)}
                        className={cn(
                          'flex w-73 shrink-0 flex-col rounded-2xl border border-border/70 bg-card/55 p-1.5 transition-colors',
                          overStatus === column.status && 'border-primary/40 bg-primary/5',
                        )}
                      >
                        <div className="flex items-center gap-2 px-2 py-1.5">
                          <span
                            className={cn(
                              'size-1.75 rounded-full',
                              STATUS_META[column.status].dotClass,
                            )}
                          />
                          <span className="text-[11px] font-semibold tracking-[0.04em] text-muted-foreground uppercase">
                            {tText(column.label)}
                          </span>
                          <span className="text-[11px] text-muted-foreground/70 tabular-nums">
                            {columnTasks.length}
                          </span>
                        </div>
                        <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-0.5 pb-2">
                          {column.status === 'open' && <ColumnAdd projectId={projectId} />}
                          <AnimatePresence initial={false}>
                            {cards.map((task) => (
                              <KanbanCard
                                key={task.id}
                                task={task}
                                dragging={draggingId === task.id}
                                onOpen={openTask}
                                onMove={moveTask}
                                onToggle={toggleTask}
                                onDragStart={startDrag}
                                onDragEnd={endDrag}
                              />
                            ))}
                          </AnimatePresence>
                          {columnTasks.length === 0 && (
                            <p className="px-1.5 py-8 text-center text-[11px] text-muted-foreground/55">
                              {column.status === 'open'
                                ? t('拖放卡片到这里')
                                : column.status === 'in_progress'
                                  ? t('开始一项待办后出现在这里')
                                  : t('完成的任务会归档到这里')}
                            </p>
                          )}
                          {column.status === 'completed' && columnTasks.length > DONE_PREVIEW && (
                            <button
                              type="button"
                              onClick={() => setDoneExpanded((value) => !value)}
                              className="mx-auto mt-1 rounded-lg px-3 py-1.5 text-[11px] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                            >
                              {doneExpanded
                                ? t('收起已完成')
                                : t('展开其余 {{n}} 项', { n: columnTasks.length - DONE_PREVIEW })}
                            </button>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </section>
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {(tab === 'board' || tab === 'list') && selectedTask !== undefined && (
        <TaskDetail key={selectedTask.id} task={selectedTask} onClose={closeTask} />
      )}
    </div>
  )
}
