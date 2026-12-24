/**
 * 任务标签编辑：显示 / 添加 / 移除标签，默认标签带 emoji 与颜色。
 */
import { useState } from 'react'
import { X } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { useT } from '@/i18n'
import type { Task, TaskPatch } from '@/domain/task'
import { normalizeTag, tagMeta } from '@/domain/tags'
import { cn } from '@/lib/utils'
import { useAppDispatch } from '@/store/hooks'
import { todoActions } from '@/store/todoSlice'

/** 标签编辑器属性。 */
export interface TaskTagsProps {
  task: Task
}

/** 标签行：胶囊 + 新标签输入框。 */
export function TaskTags({ task }: TaskTagsProps) {
  const { t } = useT()
  const dispatch = useAppDispatch()
  const [draft, setDraft] = useState('')

  const update = (patch: TaskPatch): void => {
    dispatch(todoActions.updateRequested({ id: task.id, patch }))
  }

  const addTag = (raw: string): void => {
    const name = normalizeTag(raw)
    if (name.length === 0) return
    if (task.tags.some((tag) => tag.toLowerCase() === name.toLowerCase())) {
      setDraft('')
      return
    }
    update({ tags: [...task.tags, name] })
    setDraft('')
  }

  const removeTag = (name: string): void => {
    update({ tags: task.tags.filter((tag) => tag !== name) })
  }

  return (
    <div className="flex flex-wrap items-center gap-1">
      {task.tags.map((tag) => {
        const meta = tagMeta(tag)
        return (
          <span
            key={tag}
            className="flex h-4.5 items-center gap-1 rounded-md border border-border/80 pl-1.5 text-[10.5px] text-muted-foreground"
          >
            {meta !== null ? (
              <span className={cn('size-1.5 rounded-full', meta.dotClass)} />
            ) : null}
            <span>{meta?.emoji !== undefined ? `${meta.emoji} ` : ''}{tag}</span>
            <button
              type="button"
              aria-label={t('移除标签 {{tag}}', { tag })}
              onClick={() => removeTag(tag)}
              className="flex size-4 items-center justify-center rounded text-muted-foreground/50 hover:bg-accent hover:text-foreground"
            >
              <X className="size-2.5" />
            </button>
          </span>
        )
      })}

      <Input
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault()
            addTag(draft)
          }
          if (event.key === 'Escape') setDraft('')
        }}
        onBlur={() => addTag(draft)}
        placeholder={t('+ 标签')}
        aria-label={t('添加标签')}
        list="task-tag-suggestions"
        className="h-5 w-20 rounded-md border-dashed bg-transparent px-1.5 text-[10.5px] shadow-none"
      />
      <datalist id="task-tag-suggestions">
        {['Research', 'Feature', 'Fix-Bug', 'Refactor', 'Performance', 'Test', 'Design'].map(
          (name) => (
            <option key={name} value={name} />
          ),
        )}
      </datalist>
    </div>
  )
}
