/**
 * 右侧任务详情面板：查看与编辑单个任务。
 */
import { useState } from 'react'
import { ChevronDown, Trash2, X } from 'lucide-react'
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
import { useDeleteTask, useUpdateTask } from '@/hooks/useTasks'
import type { Task, TaskBucket } from '@/domain/task'
import { VIEW_META } from '@/domain/views'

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
 * 所有写入都经过 React Query 的 mutation，成功后任务集合自动失效刷新。
 */
export function TaskDetail({ task, onClose }: TaskDetailProps) {
  const [title, setTitle] = useState(task.title)
  const [notes, setNotes] = useState(task.notes)
  const [error, setError] = useState<string | null>(null)
  const updateTask = useUpdateTask()
  const deleteTask = useDeleteTask()
  const completed = task.status === 'completed'

  const commitTitle = (): void => {
    const next = title.trim()
    if (next === task.title) return
    if (next.length === 0) {
      setError('任务标题不能为空')
      setTitle(task.title)
      return
    }
    setError(null)
    updateTask.mutate({ id: task.id, patch: { title: next } })
  }

  const commitNotes = (): void => {
    if (notes === task.notes) return
    updateTask.mutate({ id: task.id, patch: { notes } })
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
                updateTask.mutate({
                  id: task.id,
                  patch: { status: checked === true ? 'completed' : 'open' },
                })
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
                updateTask.mutate({
                  id: task.id,
                  patch: { dueDate: event.target.value === '' ? null : event.target.value },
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
                  onValueChange={(value) =>
                    updateTask.mutate({ id: task.id, patch: { bucket: value as TaskBucket } })
                  }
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
              disabled={deleteTask.isPending}
              onClick={() => deleteTask.mutate(task.id, { onSuccess: onClose })}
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
