/**
 * 右侧任务详情面板：查看与编辑单个任务。
 *
 * 视觉上是一张「纸」：标题区、字段列表、备注与页脚工具条，
 * 对应 Things 打开待办后展开的样式。
 */
import { useState } from 'react'
import {
  CalendarDays,
  Check,
  ChevronDown,
  CircleDot,
  Flag,
  Folder,
  Layers,
  Link2,
  Pin,
  PinOff,
  Trash2,
  X,
} from 'lucide-react'
import { TaskActivityPanel } from '@/components/activity/TaskActivityPanel'
import { TaskTags } from '@/components/TaskTags'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Textarea } from '@/components/ui/textarea'
import { useT } from '@/i18n'
import type {
  Task,
  TaskBucket,
  TaskPatch,
  TaskPriority,
  TaskStatus,
} from '@/domain/task'
import { TASK_PRIORITIES } from '@/domain/task'
import { VIEW_META } from '@/domain/views'
import { PRIORITY_META, STATUS_META } from '@/lib/taskMeta'
import { copyToClipboard, taskMarkdownLink, taskUri } from '@/lib/taskLink'
import { cn } from '@/lib/utils'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { todoActions } from '@/store/todoSlice'
import { selectProjects, selectWorkspaceId } from '@/store/workspaceSelectors'

/** 任务详情面板属性。 */
export interface TaskDetailProps {
  task: Task
  onClose: () => void
}

/** 可选归属清单（与视图同名的四个桶）。 */
const BUCKETS: TaskBucket[] = ['inbox', 'today', 'anytime', 'someday']

/** 字段行的标题列。 */
function FieldLabel({ icon: Icon, children }: { icon: typeof Flag; children: string }) {
  const { tText } = useT()
  return (
    <span className="flex w-14 shrink-0 items-center gap-1.5 text-[12px] text-muted-foreground">
      <Icon className="size-3.5 text-muted-foreground/70" />
      {tText(children)}
    </span>
  )
}

/**
 * 右侧任务详情：编辑标题、备注、日期、归属，完成或删除任务。
 *
 * 所有写入都 dispatch 到 Redux，由 `todoSaga` 落盘并回写实体表。
 */
export function TaskDetail({ task, onClose }: TaskDetailProps) {
  const { t, tText } = useT()
  const [title, setTitle] = useState(task.title)
  const [copied, setCopied] = useState<'uri' | 'markdown' | null>(null)
  const [notes, setNotes] = useState(task.notes)
  const [error, setError] = useState<string | null>(null)
  const dispatch = useAppDispatch()
  const projects = useAppSelector(selectProjects)
  const workspaceId = useAppSelector(selectWorkspaceId)
  const completed = task.status === 'completed'
  const project = projects.find((candidate) => candidate.id === task.projectId) ?? null

  const update = (patch: TaskPatch): void => {
    dispatch(todoActions.updateRequested({ id: task.id, patch }))
  }

  const commitTitle = (): void => {
    const next = title.trim()
    if (next === task.title) return
    if (next.length === 0) {
      setError(t('任务标题不能为空'))
      setTitle(task.title)
      return
    }
    setError(null)
    update({ title: next })
  }

  const commitNotes = (): void => {
    if (notes === task.notes) return
    update({ notes })
  }

  /** 复制 URI 或 Markdown 链接，短暂显示完成态。 */
  const copy = (kind: 'uri' | 'markdown'): void => {
    const text = kind === 'uri' ? taskUri(workspaceId, task.id) : taskMarkdownLink(task, workspaceId)
    void copyToClipboard(text).then((ok) => {
      if (!ok) return
      setCopied(kind)
      window.setTimeout(() => setCopied(null), 1500)
    })
  }

  /** 字段行右侧的触发器样式。 */
  const triggerClass =
    'flex h-8 min-w-0 flex-1 items-center justify-end gap-1 rounded-md px-1 text-[12.5px] text-foreground/90 transition-colors hover:bg-accent/60 hover:text-foreground'

  return (
    <aside className="flex w-105 shrink-0 flex-col border-l border-border bg-card">
      <div className="flex h-11 shrink-0 items-center justify-between border-b border-border/70 pr-2 pl-4">
        <span className="text-[11px] font-medium tracking-[0.12em] text-muted-foreground/80 uppercase">
          {t('任务详情')}
        </span>
        <div className="flex items-center gap-0.5">
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => update({ pinned: !task.pinned })}
            aria-label={task.pinned ? t('取消置顶') : t('置顶')}
            title={task.pinned ? t('取消置顶') : t('置顶')}
          >
            {task.pinned ? (
              <PinOff className="size-4 text-primary" />
            ) : (
              <Pin className="size-4 text-muted-foreground" />
            )}
          </Button>
          <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label={t('关闭详情')}>
            <X className="size-4 text-muted-foreground" />
          </Button>
        </div>
      </div>

      <ScrollArea className="min-h-0 flex-1">
        <div className="flex min-w-0 flex-col px-4 pt-4 pb-5">
          <div className="flex items-start gap-2.5">
            <Checkbox
              checked={completed}
              aria-label={completed ? t('标记为未完成') : t('标记为已完成')}
              className="mt-2 size-4.5 rounded-full border-[1.5px] border-input/80 shadow-none"
              onCheckedChange={(checked) =>
                update({ status: checked === true ? 'completed' : 'open' })
              }
            />
            <div className="min-w-0 flex-1">
              <Input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                onBlur={commitTitle}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') event.currentTarget.blur()
                  if (event.key === 'Escape') {
                    setTitle(task.title)
                    event.currentTarget.blur()
                  }
                }}
                aria-label={t('任务标题')}
                className="h-9 border-transparent bg-transparent px-1 text-[17px] font-medium shadow-none focus-visible:border-transparent focus-visible:ring-0 dark:bg-transparent"
              />
              <p className="px-1 text-[11.5px] text-muted-foreground">
                {project?.name ?? t('无项目')} · {tText(VIEW_META[task.bucket].label)}
              </p>
              {error !== null && <p className="px-1 text-[11px] text-destructive">{error}</p>}
            </div>
          </div>

          <div className="mt-4 flex min-w-0 flex-col divide-y divide-border/60 overflow-hidden rounded-lg border border-border/70">
            <div className="flex h-9 items-center gap-2 px-2.5">
              <FieldLabel icon={CalendarDays}>{t('到期日')}</FieldLabel>
              <Input
                id="task-due-date"
                type="date"
                value={task.dueDate ?? ''}
                aria-label={t('到期日')}
                onChange={(event) =>
                  update({
                    dueDate: event.target.value === '' ? null : event.target.value,
                  })
                }
                className="h-7 min-w-0 flex-1 border-0 bg-transparent px-0 text-right text-[12.5px] text-foreground/90 shadow-none focus-visible:border-0 focus-visible:ring-0 dark:bg-transparent"
              />
            </div>

            <div className="flex h-9 items-center gap-2 px-2.5">
              <FieldLabel icon={Layers}>{t('归属')}</FieldLabel>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button type="button" className={triggerClass}>
                    {tText(VIEW_META[task.bucket].label)}
                    <ChevronDown className="size-3.5 text-muted-foreground/60" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-44">
                  <DropdownMenuLabel>{t('移动到')}</DropdownMenuLabel>
                  <DropdownMenuRadioGroup
                    value={task.bucket}
                    onValueChange={(value) => update({ bucket: value as TaskBucket })}
                  >
                    {BUCKETS.map((bucket) => (
                      <DropdownMenuRadioItem key={bucket} value={bucket}>
                        {tText(VIEW_META[bucket].label)}
                      </DropdownMenuRadioItem>
                    ))}
                  </DropdownMenuRadioGroup>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            <div className="flex h-9 items-center gap-2 px-2.5">
              <FieldLabel icon={CircleDot}>{t('状态')}</FieldLabel>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button type="button" className={triggerClass}>
                    <span className="flex items-center gap-1.5">
                      <span
                        className={cn(
                          'size-1.5 rounded-full',
                          STATUS_META[task.status].dotClass,
                        )}
                      />
                      {tText(STATUS_META[task.status].label)}
                    </span>
                    <ChevronDown className="size-3.5 text-muted-foreground/60" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-44">
                  <DropdownMenuLabel>{t('看板列')}</DropdownMenuLabel>
                  <DropdownMenuRadioGroup
                    value={task.status}
                    onValueChange={(value) => update({ status: value as TaskStatus })}
                  >
                    {(['open', 'in_progress', 'completed'] as TaskStatus[]).map((status) => (
                      <DropdownMenuRadioItem key={status} value={status}>
                        {tText(STATUS_META[status].label)}
                      </DropdownMenuRadioItem>
                    ))}
                  </DropdownMenuRadioGroup>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            <div className="flex h-9 items-center gap-2 px-2.5">
              <FieldLabel icon={Flag}>{t('优先级')}</FieldLabel>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button type="button" className={triggerClass}>
                    <span className="flex items-center gap-1.5">
                      <span
                        className={cn(
                          'size-1.5 rounded-full',
                          PRIORITY_META[task.priority].dotClass,
                        )}
                      />
                      {tText(PRIORITY_META[task.priority].label)}
                    </span>
                    <ChevronDown className="size-3.5 text-muted-foreground/60" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-44">
                  <DropdownMenuLabel>{t('优先级')}</DropdownMenuLabel>
                  <DropdownMenuRadioGroup
                    value={task.priority}
                    onValueChange={(value) => update({ priority: value as TaskPriority })}
                  >
                    {TASK_PRIORITIES.map((priority) => (
                      <DropdownMenuRadioItem key={priority} value={priority}>
                        {tText(PRIORITY_META[priority].label)}
                      </DropdownMenuRadioItem>
                    ))}
                  </DropdownMenuRadioGroup>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            <div className="flex h-9 items-center gap-2 px-2.5">
              <FieldLabel icon={Folder}>{t('项目')}</FieldLabel>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button type="button" className={triggerClass}>
                    <span className="truncate">{project?.name ?? t('无项目')}</span>
                    <ChevronDown className="size-3.5 text-muted-foreground/60" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-52">
                  <DropdownMenuLabel>{t('移动到项目')}</DropdownMenuLabel>
                  <DropdownMenuRadioGroup
                    value={task.projectId ?? 'none'}
                    onValueChange={(value) =>
                      update({ projectId: value === 'none' ? null : value })
                    }
                  >
                    <DropdownMenuRadioItem value="none">{t('无项目')}</DropdownMenuRadioItem>
                    {projects.map((candidate) => (
                      <DropdownMenuRadioItem key={candidate.id} value={candidate.id}>
                        {candidate.name}
                      </DropdownMenuRadioItem>
                    ))}
                  </DropdownMenuRadioGroup>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>

          <div className="mt-5 flex flex-col gap-1.5">
            <span className="text-[10.5px] font-medium tracking-widest text-muted-foreground/80 uppercase">
              {t('备注')}
            </span>
            <Textarea
              id="task-notes"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              onBlur={commitNotes}
              placeholder={t('补充上下文、验收标准或写回证据…')}
              aria-label={t('备注')}
              className="min-h-24 resize-none border-0 bg-transparent px-0 py-0 text-[13px] leading-5 shadow-none focus-visible:ring-0 dark:bg-transparent"
            />
          </div>

          <div className="mt-2 flex flex-col gap-1">
            <span className="px-0.5 text-[10.5px] text-muted-foreground/70">{t('标签')}</span>
            <TaskTags task={task} />
          </div>

          <TaskActivityPanel task={task} workspaceId={workspaceId} />

          <div className="mt-4 min-w-0 overflow-hidden rounded-lg bg-muted/45 p-2.5">
            <p className="text-[10.5px] font-medium tracking-widest text-muted-foreground/80 uppercase">
              {t('任务链接')}
            </p>
            <code className="mt-1 block w-full font-mono text-[10.5px] break-all text-muted-foreground">
              {taskUri(workspaceId, task.id)}
            </code>
            <div className="mt-1.5 flex items-center gap-1">
              <Button variant="ghost" size="xs" className="gap-1" onClick={() => copy('uri')}>
                {copied === 'uri' ? <Check className="size-3" /> : <Link2 className="size-3" />}
                {t('复制 URI')}
              </Button>
              <Button
                variant="ghost"
                size="xs"
                className="gap-1"
                onClick={() => copy('markdown')}
              >
                {copied === 'markdown' ? (
                  <Check className="size-3" />
                ) : (
                  <Link2 className="size-3" />
                )}
                {t('复制 Markdown')}
              </Button>
            </div>
          </div>
        </div>
      </ScrollArea>

      <div className="flex h-11 shrink-0 items-center justify-between border-t border-border/70 px-2">
        <Button
          variant="ghost"
          size="xs"
          className="gap-1.5 text-destructive hover:bg-destructive/10 hover:text-destructive"
          onClick={() => {
            dispatch(todoActions.deleteRequested(task.id))
            onClose()
          }}
        >
          <Trash2 className="size-3.5" />
          {t('删除任务')}
        </Button>
      </div>
    </aside>
  )
}
