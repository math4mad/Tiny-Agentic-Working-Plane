/**
 * 快速添加：一行输入创建任务，支持尾部自然语言日期。
 */
import { useState, type FormEvent } from 'react'
import { CalendarDays, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useCreateTask } from '@/hooks/useTasks'
import { parseQuickAdd } from '@/domain/quickAdd'
import { addDays, formatDueDate, todayIso } from '@/domain/date'
import type { TaskBucket } from '@/domain/task'
import type { ViewId } from '@/domain/views'

/** 各视图新建任务时的默认归属清单。 */
function defaultBucket(view: ViewId): TaskBucket {
  switch (view) {
    case 'today':
      return 'today'
    case 'anytime':
      return 'anytime'
    case 'someday':
      return 'someday'
    default:
      return 'inbox'
  }
}

/**
 * 快速添加任务。
 *
 * 文案里的尾部日期会被解析：`整理周会纪要 明天` 会创建一条明天到期的任务。
 * 「计划」视图下若没写日期，默认安排到明天，避免新建后立刻消失。
 */
export function QuickAdd({ view }: { view: ViewId }) {
  const [value, setValue] = useState('')
  const [error, setError] = useState<string | null>(null)
  const createTask = useCreateTask()

  const parsed = parseQuickAdd(value)
  const fallbackDue = view === 'upcoming' ? addDays(todayIso(), 1) : null
  const dueDate = parsed.dueDate ?? fallbackDue

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    const title = parsed.title.trim()
    if (title.length === 0) {
      setError('请输入任务标题')
      return
    }

    setError(null)
    try {
      await createTask.mutateAsync({ title, bucket: defaultBucket(view), dueDate })
      setValue('')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '创建任务失败')
    }
  }

  return (
    <form onSubmit={handleSubmit} className="px-4">
      <div className="relative">
        <Plus className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={value}
          onChange={(event) => {
            setValue(event.target.value)
            if (error) setError(null)
          }}
          placeholder="新建任务，例如：整理周会纪要 明天"
          aria-label="新建任务"
          className="h-10 pr-28 pl-9"
          autoComplete="off"
        />
        {dueDate !== null && (
          <div className="pointer-events-none absolute top-1/2 right-3 flex -translate-y-1/2 items-center gap-1 text-xs text-primary">
            <CalendarDays className="size-3.5" />
            {formatDueDate(dueDate)}
          </div>
        )}
      </div>
      <div className="flex min-h-6 items-center justify-between px-1">
        <p className="text-xs text-destructive">{error}</p>
        {value.trim().length > 0 && (
          <Button
            type="submit"
            variant="ghost"
            size="xs"
            className="text-muted-foreground"
            disabled={createTask.isPending}
          >
            回车添加
          </Button>
        )}
      </div>
    </form>
  )
}
