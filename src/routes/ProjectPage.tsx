/**
 * 项目主页：摘要指标 + 看板。
 */
import { Link, useNavigate, useParams, useSearch } from '@tanstack/react-router'
import { ArrowLeft, Link2, MoreHorizontal } from 'lucide-react'
import { QuickAdd } from '@/components/QuickAdd'
import { TaskDetail } from '@/components/TaskDetail'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { formatDueDate } from '@/domain/date'
import { isOverdue, type Task, type TaskStatus } from '@/domain/task'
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
      className="cursor-default rounded-md border border-border bg-card p-2.5 shadow-sm transition-colors hover:border-primary/40 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
    >
      <div className="flex items-start gap-2">
        <span className={cn('mt-1.5 size-1.5 shrink-0 rounded-full', priority.dotClass)} />
        <p className="min-w-0 flex-1 text-sm leading-5">{task.title}</p>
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

      <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 pl-3.5 text-[11px] text-muted-foreground">
        <span className={priority.textClass}>{priority.label}</span>
        {task.dueDate !== null && (
          <span className={overdue ? 'text-destructive' : undefined}>
            · {formatDueDate(task.dueDate)}
          </span>
        )}
        {task.tags.slice(0, 2).map((tag) => (
          <Badge key={tag} variant="secondary" className="h-4 px-1.5 text-[10px]">
            {tag}
          </Badge>
        ))}
      </div>
    </div>
  )
}

/** 摘要指标卡。 */
function StatCard({ label, value, accent }: { label: string; value: number; accent?: string }) {
  return (
    <div className="rounded-lg border border-border bg-card px-3 py-2.5">
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p className={cn('mt-0.5 text-xl font-semibold tabular-nums', accent)}>{value}</p>
    </div>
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

  const openTask = (id: string): void => {
    void navigate({
      to: '/projects/$projectId',
      params: { projectId },
      search: { task: id },
    })
  }

  const closeTask = (): void => {
    void navigate({ to: '/projects/$projectId', params: { projectId }, search: {} })
  }

  const moveTask = (task: Task, status: TaskStatus): void => {
    dispatch(todoActions.updateRequested({ id: task.id, patch: { status } }))
  }

  return (
    <div className="flex min-w-0 flex-1">
      <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="px-7 pt-6 pb-3">
          <Link
            to="/$view"
            params={{ view: 'today' }}
            search={{}}
            className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" />
            返回今天
          </Link>
          <div className="mt-2 flex items-end justify-between gap-4">
            <div className="min-w-0">
              <h1 className="truncate text-2xl font-semibold tracking-tight">{project.name}</h1>
              <p className="mt-0.5 text-sm text-muted-foreground">
                {area?.name ?? '未分组'}
                {project.description.length > 0 && ` · ${project.description}`}
              </p>
            </div>
            <span className="pb-0.5 text-sm tabular-nums text-muted-foreground">
              {summary.total} 项任务
            </span>
          </div>
        </header>

        <div className="grid grid-cols-5 gap-2 px-7 pb-3">
          <StatCard label="总任务" value={summary.total} />
          <StatCard label="待办" value={summary.todo} />
          <StatCard label="进行中" value={summary.inProgress} accent="text-sky-600" />
          <StatCard label="已完成" value={summary.done} accent="text-emerald-600" />
          <StatCard
            label="逾期 / 高优"
            value={summary.overdue + summary.highPriority}
            accent={summary.overdue > 0 ? 'text-destructive' : undefined}
          />
        </div>

        {summary.tags.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 px-7 pb-3">
            <span className="text-[11px] text-muted-foreground">标签</span>
            {summary.tags.map(({ tag, count }) => (
              <Badge key={tag} variant="secondary" className="text-[11px]">
                {tag}
                <span className="ml-1 text-muted-foreground">{count}</span>
              </Badge>
            ))}
          </div>
        )}

        <QuickAdd projectId={projectId} />

        <section className="mt-2 min-h-0 flex-1 overflow-x-auto px-4 pb-4">
          <div className="flex h-full gap-3">
            {COLUMNS.map((column) => (
              <div
                key={column.status}
                className="flex w-72 shrink-0 flex-col rounded-lg bg-muted/35 p-2"
              >
                <div className="flex items-center gap-2 px-1.5 py-1.5">
                  <span className={cn('size-1.5 rounded-full', STATUS_META[column.status].dotClass)} />
                  <span className="text-xs font-medium">{column.label}</span>
                  <span className="ml-auto text-[11px] tabular-nums text-muted-foreground">
                    {groups[column.status].length}
                  </span>
                </div>
                <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto">
                  {groups[column.status].map((task) => (
                    <KanbanCard key={task.id} task={task} onOpen={openTask} onMove={moveTask} />
                  ))}
                  {groups[column.status].length === 0 && (
                    <p className="px-1.5 py-3 text-[11px] text-muted-foreground/60">暂无任务</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>

      {selectedTask !== undefined && (
        <TaskDetail key={selectedTask.id} task={selectedTask} onClose={closeTask} />
      )}
    </div>
  )
}
