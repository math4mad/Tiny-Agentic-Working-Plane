/**
 * 右侧任务详情面板：查看与编辑单个任务。
 */
import { useState } from 'react'
import { Check, ChevronDown, Link2, Trash2, X } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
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
import { Separator } from '@/components/ui/separator'
import { Textarea } from '@/components/ui/textarea'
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

/**
 * 右侧任务详情：编辑标题、备注、日期、归属，完成或删除任务。
 *
 * 所有写入都 dispatch 到 Redux，由 `todoSaga` 落盘并回写实体表。
 */
export function TaskDetail({ task, onClose }: TaskDetailProps) {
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
      setError('任务标题不能为空')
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

  return (
    <aside className="flex w-90 shrink-0 flex-col border-l border-border bg-card">
      <div className="flex items-center justify-between px-4 py-3">
        <span className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
          任务详情
        </span>
        <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label="关闭详情">
          <X />
        </Button>
      </div>

      <ScrollArea className="min-h-0 flex-1">
        <div className="flex flex-col gap-4 px-5 pb-6">
          <div className="flex items-start gap-3">
            <Checkbox
              checked={completed}
              aria-label={completed ? '标记为未完成' : '标记为已完成'}
              className="mt-2"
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
                aria-label="任务标题"
                className="h-10 border-transparent bg-transparent px-2 text-base font-medium shadow-none"
              />
              {error !== null && <p className="px-2 text-xs text-destructive">{error}</p>}
            </div>
          </div>

          <div className="flex flex-col gap-2 px-2">
            <label className="text-xs font-medium text-muted-foreground" htmlFor="task-due-date">
              到期日
            </label>
            <Input
              id="task-due-date"
              type="date"
              value={task.dueDate ?? ''}
              onChange={(event) =>
                update({
                  dueDate: event.target.value === '' ? null : event.target.value,
                })
              }
            />
          </div>

          <div className="flex flex-col gap-2 px-2">
            <span className="text-xs font-medium text-muted-foreground">归属</span>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="w-full justify-between font-normal">
                  {VIEW_META[task.bucket].label}
                  <ChevronDown className="size-4 text-muted-foreground" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-44">
                <DropdownMenuLabel>移动到</DropdownMenuLabel>
                <DropdownMenuRadioGroup
                  value={task.bucket}
                  onValueChange={(value) => update({ bucket: value as TaskBucket })}
                >
                  {BUCKETS.map((bucket) => (
                    <DropdownMenuRadioItem key={bucket} value={bucket}>
                      {VIEW_META[bucket].label}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <div className="flex flex-col gap-2 px-2">
            <span className="text-xs font-medium text-muted-foreground">状态</span>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="w-full justify-between font-normal">
                  <span className="flex items-center gap-2">
                    <span className={`size-1.5 rounded-full ${STATUS_META[task.status].dotClass}`} />
                    {STATUS_META[task.status].label}
                  </span>
                  <ChevronDown className="size-4 text-muted-foreground" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-44">
                <DropdownMenuLabel>看板列</DropdownMenuLabel>
                <DropdownMenuRadioGroup
                  value={task.status}
                  onValueChange={(value) => update({ status: value as TaskStatus })}
                >
                  {(['open', 'in_progress', 'completed'] as TaskStatus[]).map((status) => (
                    <DropdownMenuRadioItem key={status} value={status}>
                      {STATUS_META[status].label}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <div className="flex flex-col gap-2 px-2">
            <span className="text-xs font-medium text-muted-foreground">优先级</span>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="w-full justify-between font-normal">
                  <span className="flex items-center gap-2">
                    <span className={`size-1.5 rounded-full ${PRIORITY_META[task.priority].dotClass}`} />
                    {PRIORITY_META[task.priority].label}
                  </span>
                  <ChevronDown className="size-4 text-muted-foreground" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-44">
                <DropdownMenuLabel>优先级</DropdownMenuLabel>
                <DropdownMenuRadioGroup
                  value={task.priority}
                  onValueChange={(value) => update({ priority: value as TaskPriority })}
                >
                  {TASK_PRIORITIES.map((priority) => (
                    <DropdownMenuRadioItem key={priority} value={priority}>
                      {PRIORITY_META[priority].label}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <div className="flex flex-col gap-2 px-2">
            <span className="text-xs font-medium text-muted-foreground">所属项目</span>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="w-full justify-between font-normal">
                  <span className="truncate">{project?.name ?? '无项目'}</span>
                  <ChevronDown className="size-4 text-muted-foreground" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-52">
                <DropdownMenuLabel>移动到项目</DropdownMenuLabel>
                <DropdownMenuRadioGroup
                  value={task.projectId ?? 'none'}
                  onValueChange={(value) =>
                    update({ projectId: value === 'none' ? null : value })
                  }
                >
                  <DropdownMenuRadioItem value="none">无项目</DropdownMenuRadioItem>
                  {projects.map((candidate) => (
                    <DropdownMenuRadioItem key={candidate.id} value={candidate.id}>
                      {candidate.name}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <div className="flex flex-col gap-2 px-2">
            <span className="text-xs font-medium text-muted-foreground">任务链接</span>
            <div className="flex items-center gap-1.5">
              <code className="min-w-0 flex-1 truncate rounded-md border border-border bg-muted/40 px-2 py-1.5 text-[11px] text-muted-foreground">
                {taskUri(workspaceId, task.id)}
              </code>
              <Button
                variant="outline"
                size="xs"
                className="gap-1"
                onClick={() => {
                  void copyToClipboard(taskUri(workspaceId, task.id)).then((ok) => {
                    if (!ok) return
                    setCopied('uri')
                    window.setTimeout(() => setCopied(null), 1500)
                  })
                }}
              >
                {copied === 'uri' ? <Check className="size-3" /> : <Link2 className="size-3" />}
                复制
              </Button>
            </div>
            <Button
              variant="outline"
              size="xs"
              className="gap-1 self-start"
              onClick={() => {
                void copyToClipboard(taskMarkdownLink(task, workspaceId)).then((ok) => {
                  if (!ok) return
                  setCopied('markdown')
                  window.setTimeout(() => setCopied(null), 1500)
                })
              }}
            >
              {copied === 'markdown' ? <Check className="size-3" /> : <Link2 className="size-3" />}
              复制 Markdown 链接
            </Button>
            <p className="text-[11px] text-muted-foreground/80">
              格式：[任务名](workingplane://workspace/…/task/…)
            </p>
          </div>

          <div className="flex flex-col gap-2 px-2">
            <label className="text-xs font-medium text-muted-foreground" htmlFor="task-notes">
              备注
            </label>
            <Textarea
              id="task-notes"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              onBlur={commitNotes}
              placeholder="补充上下文、验收标准或写回证据…"
              className="min-h-28 resize-none"
            />
          </div>

          {task.tags.length > 0 && (
            <div className="flex flex-wrap gap-1 px-2">
              {task.tags.map((tag) => (
                <Badge key={tag} variant="secondary">
                  {tag}
                </Badge>
              ))}
            </div>
          )}

          <div className="px-2">
            <Separator />
          </div>

          <div className="px-2">
            <Button
              variant="ghost"
              className="w-full justify-start gap-2 text-destructive hover:bg-destructive/10 hover:text-destructive"
              onClick={() => {
                dispatch(todoActions.deleteRequested(task.id))
                onClose()
              }}
            >
              <Trash2 className="size-4" data-icon="inline-start" />
              删除任务
            </Button>
          </div>
        </div>
      </ScrollArea>
    </aside>
  )
}
