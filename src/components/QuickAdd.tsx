/**
 * 快速添加：一行输入创建任务，支持尾部自然语言日期。
 */
import { useState, type FormEvent } from 'react'
import * as E from 'fp-ts/Either'
import { CalendarDays, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useT } from '@/i18n'
import { addDays, formatDueDate, todayIso } from '@/domain/date'
import { parseQuickAdd } from '@/domain/quickAdd'
import type { TaskBucket } from '@/domain/task'
import { validateTaskDraft } from '@/domain/validation'
import type { ViewId } from '@/domain/views'
import { useAppDispatch } from '@/store/hooks'
import { todoActions } from '@/store/todoSlice'

/** 各视图新建任务时的默认归属清单。 */
function defaultBucket(view: ViewId | undefined): TaskBucket {
  switch (view) {
    case 'today':
      return 'today'
    case 'anytime':
      return 'anytime'
    case 'someday':
      return 'someday'
    case 'pending':
      return 'pending'
    default:
      return 'inbox'
  }
}

/**
 * 快速添加任务。
 *
 * 文案里的尾部日期会被解析：`整理周会纪要 明天` 会创建一条明天到期的任务。
 * 「计划」视图下若没写日期，默认安排到明天，避免新建后立刻消失。
 * 提交只 dispatch 请求，落盘与失败提示由 `todoSaga` 负责。
 */
export function QuickAdd({
  view,
  projectId = null,
}: {
  view?: ViewId
  projectId?: string | null
}) {
  const [value, setValue] = useState('')
  const [error, setError] = useState<string | null>(null)
  const { lang, t, tText } = useT()
  const dispatch = useAppDispatch()

  const parsed = parseQuickAdd(value)
  const fallbackDue = view === 'upcoming' ? addDays(todayIso(), 1) : null
  const dueDate = view === 'pending' ? null : (parsed.dueDate ?? fallbackDue)

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    const title = parsed.title.trim()
    if (title.length === 0) {
      setError(t('请输入任务标题'))
      return
    }

    const validated = validateTaskDraft({
      title,
      bucket: defaultBucket(view),
      projectId,
      dueDate,
    })
    if (E.isLeft(validated)) {
      setError(tText(validated.left[0].message))
      return
    }

    setError(null)
    dispatch(todoActions.createRequested(validated.right))
    setValue('')
  }

  return (
    <form onSubmit={handleSubmit} className="pb-1">
      <div className="flex h-10 items-center gap-2.5 rounded-lg px-3 transition-colors hover:bg-accent/50 focus-within:bg-accent/50">
        <Plus className="size-4 shrink-0 text-muted-foreground/80" />
        <Input
          value={value}
          onChange={(event) => {
            setValue(event.target.value)
            if (error) setError(null)
          }}
          placeholder={t('新建任务，例如：整理周会纪要 明天')}
          aria-label={t('新建任务')}
          className="h-9 flex-1 border-0 bg-transparent px-0 text-[14.5px] shadow-none focus-visible:border-0 focus-visible:ring-0 dark:bg-transparent"
          autoComplete="off"
        />
        {dueDate !== null && (
          <span className="flex shrink-0 items-center gap-1 text-[11px] text-primary">
            <CalendarDays className="size-3.5" />
            {formatDueDate(dueDate, new Date(), lang)}
          </span>
        )}
        {value.trim().length > 0 && (
          <Button type="submit" variant="ghost" size="xs" className="shrink-0 text-muted-foreground">
            {t('回车添加')}
          </Button>
        )}
      </div>
      <p className="px-3 text-[11px] text-destructive">{error}</p>
    </form>
  )
}
