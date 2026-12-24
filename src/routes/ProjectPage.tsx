/**
 * 项目主页：摘要指标 + 页签（总览 / TimeLine / Stage / Git Tree / Research）。
 */
import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearch } from '@tanstack/react-router'
import * as E from 'fp-ts/Either'
import { ArrowLeft, Link2, MoreHorizontal, Plus } from 'lucide-react'
import { TaskDetail } from '@/components/TaskDetail'
import {
  GitTreePanel,
  ReadmePanel,
  ResearchPanel,
  StagePanel,
  TimelinePanel,
} from '@/components/project/ProjectPanels'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { formatDueDate } from '@/domain/date'
import { parseQuickAdd } from '@/domain/quickAdd'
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

/** 项目视图页签。 */
const TABS = [
  { id: 'overview', label: 'Overview 项目总览' },
  { id: 'board', label: 'Board 看板' },
  { id: 'timeline', label: 'TimeLine' },
  { id: 'stage', label: 'Stage 阶段总结' },
  { id: 'git', label: 'Git Tree' },
  { id: 'research', label: 'Research 调研文档' },
] as const

/** 页签 id。 */
type TabId = (typeof TABS)[number]['id']

/** 把 URL 里的 tab 参数收敛到合法值。 */
function toTabId(raw: string | undefined): TabId {
  return TABS.some((tab) => tab.id === raw) ? (raw as TabId) : 'overview'
}

/** 看板卡片。 */
function KanbanCard({
  task,
  onOpen,
  onMove,
}: {
  task: Task
  onOpen: (id: string) => void
  onMove: (task: Task, status: TaskStatus) => void
}) {
  const priority = PRIORITY_META[task.priority]
  const overdue = isOverdue(task)
  const workspaceId = useAppSelector(selectWorkspaceId)

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onOpen(task.id)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          onOpen(task.id)
        }
      }}
      className="cursor-default rounded-lg border border-border/70 bg-card p-2.5 transition-all hover:border-border hover:shadow-sm focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none"
    >
      <div className="flex items-start gap-2">
        <span className={cn('mt-1.5 size-1.5 shrink-0 rounded-full', priority.dotClass)} />
        <p className="min-w-0 flex-1 text-[13.5px] leading-5">{task.title}</p>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`移动 ${task.title}`}
              className="-mt-1 -mr-1 size-6 text-muted-foreground"
              onClick={(event) => event.stopPropagation()}
            >
              <MoreHorizontal className="size-3.5" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-36">
            <DropdownMenuLabel>移动到</DropdownMenuLabel>
            {COLUMNS.map((column) => (
              <DropdownMenuItem
                key={column.status}
                disabled={column.status === task.status}
                onSelect={() => onMove(task, column.status)}
              >
                {column.label}
              </DropdownMenuItem>
            ))}
            <DropdownMenuItem
              onSelect={() => {
                void copyToClipboard(taskMarkdownLink(task, workspaceId))
              }}
            >
              <Link2 className="mr-1.5 size-3.5" />
              复制 Markdown 链接
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 pl-3.5 text-[10.5px] text-muted-foreground">
        <span className={priority.textClass}>{priority.label}</span>
        {task.dueDate !== null && (
          <span className={overdue ? 'text-flag' : undefined}>
            · {formatDueDate(task.dueDate)}
          </span>
        )}
        {task.tags.slice(0, 2).map((tag) => (
          <Badge
            key={tag}
            variant="outline"
            className="h-4.25 rounded-md border-border/80 px-1.5 text-[10px] font-normal text-muted-foreground"
          >
            {tag}
          </Badge>
        ))}
      </div>
    </div>
  )
}

/** 看板「待办」列内联添加任务。 */
function ColumnAdd({ projectId }: { projectId: string }) {
  const [value, setValue] = useState('')
  const [error, setError] = useState<string | null>(null)
  const dispatch = useAppDispatch()
  const parsed = parseQuickAdd(value)
  const dueDate = parsed.dueDate

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    const title = parsed.title.trim()
    if (title.length === 0) {
      setError('请输入任务标题')
      return
    }

    const validated = validateTaskDraft({ title, bucket: 'inbox', projectId, dueDate })
    if (E.isLeft(validated)) {
      setError(validated.left[0].message)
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
          placeholder="添加任务"
          aria-label="在待办中添加任务"
          className="h-7 flex-1 border-0 bg-transparent px-0 text-[12.5px] shadow-none focus-visible:border-0 focus-visible:ring-0 dark:bg-transparent"
          autoComplete="off"
        />
        {dueDate !== null && (
          <span className="shrink-0 text-[10px] text-primary">{formatDueDate(dueDate)}</span>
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
        className={cn('text-[15px] font-semibold tabular-nums', accent ?? 'text-foreground')}
      >
        {value}
      </span>
      {label}
    </span>
  )
}

/** 项目主页：指标 + 标签 + 看板 + 任务详情。 */
export function ProjectPage() {
  const { projectId } = useParams({ from: '/projects/$projectId' })
  const search = useSearch({ from: '/projects/$projectId' })
  const navigate = useNavigate()
  const dispatch = useAppDispatch()
  const project = useAppSelector(selectProjectById(projectId))
  const area = useAppSelector(selectAreaById(project?.areaId ?? null))
  const tasks = useAppSelector(selectAllTasks)

  if (!project) {
    return (
      <main className="flex flex-1 flex-col items-center justify-center gap-3">
        <p className="text-sm text-muted-foreground">项目不存在或已被删除</p>
        <Button asChild variant="outline">
          <Link to="/$view" params={{ view: 'today' }} search={{}}>
            返回今天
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

  return (
    <div className="flex min-w-0 flex-1">
      <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="px-7 pt-6 pb-4">
          <Link
            to="/$view"
            params={{ view: 'today' }}
            search={{}}
            className="inline-flex items-center gap-1 text-[11.5px] text-muted-foreground/80 hover:text-foreground"
          >
            <ArrowLeft className="size-3" />
            返回今天
          </Link>
          <div className="mt-3 flex items-center justify-between gap-4">
            <div className="flex min-w-0 items-center gap-2.5">
              <ProgressRing value={summary.total === 0 ? 0 : summary.done / summary.total} />
              <h1 className="truncate text-[22px] font-semibold tracking-[-0.01em]">
                {project.name}
              </h1>
            </div>
            <span className="text-[12px] text-muted-foreground tabular-nums">
              {summary.total} 项任务
            </span>
          </div>
          <p className="mt-1 pl-8 text-[12.5px] text-muted-foreground">
            {area?.name ?? '未分组'}
            {project.description.length > 0 && ` · ${project.description}`}
          </p>
        </header>

        <div className="flex items-center gap-5 px-7 pb-3 text-[11.5px] text-muted-foreground">
          <Stat label="待办" value={summary.todo} />
          <Stat label="进行中" value={summary.inProgress} accent="text-sky-600" />
          <Stat label="已完成" value={summary.done} accent="text-emerald-600" />
          <Stat
            label="逾期 / 高优"
            value={summary.overdue + summary.highPriority}
            accent={summary.overdue > 0 ? 'text-destructive' : undefined}
          />
        </div>

        {summary.tags.length > 0 && (
          <div className="flex flex-wrap items-center gap-1 px-7 pb-3">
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

        <div className="flex flex-wrap items-center gap-1 px-7 pb-3">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => switchTab(item.id)}
              className={cn(
                'rounded-md px-2.5 py-1 text-[11.5px] transition-colors',
                tab === item.id
                  ? 'bg-secondary font-medium text-secondary-foreground'
                  : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground',
              )}
            >
              {item.label}
            </button>
          ))}
        </div>

        {tab === 'overview' ? (
          <ReadmePanel />
        ) : tab === 'timeline' ? (
          <TimelinePanel />
        ) : tab === 'stage' ? (
          <StagePanel />
        ) : tab === 'git' ? (
          <GitTreePanel />
        ) : tab === 'research' ? (
          <ResearchPanel />
        ) : (
          <>
            <section className="mt-1 min-h-0 flex-1 overflow-x-auto px-4 pb-4">
              <div className="flex h-full gap-3">
                {COLUMNS.map((column) => (
                  <div
                    key={column.status}
                    className="flex w-72 shrink-0 flex-col rounded-xl bg-muted/40 p-2"
                  >
                    <div className="flex items-center gap-2 px-1.5 py-1.5">
                      <span
                        className={cn('size-1.5 rounded-full', STATUS_META[column.status].dotClass)}
                      />
                      <span className="text-[11px] font-semibold tracking-[0.04em] text-muted-foreground uppercase">
                        {column.label}
                      </span>
                      <span className="ml-auto text-[11px] text-muted-foreground/70 tabular-nums">
                        {groups[column.status].length}
                      </span>
                    </div>
                    <div className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto">
                      {column.status === 'open' && <ColumnAdd projectId={projectId} />}
                      {groups[column.status].map((task) => (
                        <KanbanCard key={task.id} task={task} onOpen={openTask} onMove={moveTask} />
                      ))}
                      {groups[column.status].length === 0 && (
                        <p className="px-1.5 py-3 text-[11px] text-muted-foreground/50">暂无任务</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </>
        )}
      </main>

      {tab === 'board' && selectedTask !== undefined && (
        <TaskDetail key={selectedTask.id} task={selectedTask} onClose={closeTask} />
      )}
    </div>
  )
}
