/**
 * 任务详情顶部的多选标签字段：标签选项带 emoji，支持勾选 / 取消与新建自定义标签。
 */
import { useMemo, useState } from 'react'
import { ChevronDown, Plus, Tags } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { DEFAULT_TAGS, normalizeTag, tagMeta } from '@/domain/tags'
import { useT } from '@/i18n'
import { useAppSelector } from '@/store/hooks'
import { selectAllTasks } from '@/store/todoSelectors'

/** 多选标签字段属性。 */
export interface TaskTagsFieldProps {
  /** 当前任务已选标签。 */
  tags: string[]
  /** 更新任务标签列表。 */
  onChange: (tags: string[]) => void
}

/** 标签选项：默认标签 + 工作区已有自定义标签。 */
interface TagOption {
  name: string
  emoji: string
}

/** 渲染一段标签 chip（emoji + 名称）。 */
function TagPill({ option }: { option: TagOption }) {
  return (
    <span className="inline-flex h-5 max-w-32 items-center gap-1 rounded-md border border-border/80 bg-background/60 px-1.5 text-[10.5px] text-foreground/85">
      <span className="shrink-0 text-[10px] leading-none">{option.emoji}</span>
      <span className="truncate">{option.name}</span>
    </span>
  )
}

/** 顶部字段行里的标签多选触发器。 */
export function TaskTagsField({ tags, onChange }: TaskTagsFieldProps) {
  const { t } = useT()
  const allTasks = useAppSelector(selectAllTasks)
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState('')

  const options = useMemo<TagOption[]>(() => {
    const seen = new Set<string>()
    const result: TagOption[] = []
    for (const tag of DEFAULT_TAGS) {
      seen.add(tag.name.toLowerCase())
      result.push({ name: tag.name, emoji: tag.emoji })
    }
    for (const task of allTasks) {
      for (const name of task.tags) {
        if (seen.has(name.toLowerCase())) continue
        seen.add(name.toLowerCase())
        result.push({
          name,
          emoji: tagMeta(name)?.emoji ?? '🏷️',
        })
      }
    }
    return result
  }, [allTasks])

  const selected = new Set(tags.map((tag) => tag.toLowerCase()))

  const toggle = (name: string, checked: boolean): void => {
    const exists = tags.find((tag) => tag.toLowerCase() === name.toLowerCase())
    if (checked) {
      if (exists !== undefined) return
      onChange([...tags, name])
    } else {
      onChange(tags.filter((tag) => tag.toLowerCase() !== name.toLowerCase()))
    }
  }

  const addCustom = (): void => {
    const name = normalizeTag(draft)
    if (name.length === 0) return
    if (!tags.some((tag) => tag.toLowerCase() === name.toLowerCase())) {
      onChange([...tags, name])
    }
    setDraft('')
  }

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={t('标签')}
          className="flex min-h-8 min-w-0 flex-1 items-center justify-end gap-1 rounded-md px-1 py-0.5 text-right text-[12.5px] text-foreground/90 transition-colors hover:bg-accent/60 hover:text-foreground"
        >
          <span className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-1">
            {tags.length === 0 ? (
              <span className="flex items-center gap-1 text-muted-foreground">
                <Tags className="size-3.5 opacity-70" />
                {t('选择标签')}
              </span>
            ) : (
              tags.map((tag) => {
                const meta = tagMeta(tag)
                return <TagPill key={tag} option={{ name: tag, emoji: meta?.emoji ?? '🏷️' }} />
              })
            )}
          </span>
          <ChevronDown className="size-3.5 shrink-0 text-muted-foreground/60" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel>{t('标签')}</DropdownMenuLabel>
        <div className="max-h-56 overflow-y-auto">
          {options.map((option) => {
            const checked = selected.has(option.name.toLowerCase())
            return (
              <DropdownMenuCheckboxItem
                key={option.name}
                checked={checked}
                onCheckedChange={(value) => toggle(option.name, value === true)}
                onSelect={(event) => event.preventDefault()}
              >
                <span className="shrink-0 text-[13px] leading-none">{option.emoji}</span>
                <span className="min-w-0 flex-1 truncate">{option.name}</span>
              </DropdownMenuCheckboxItem>
            )
          })}
        </div>
        <DropdownMenuSeparator />
        <div
          className="flex items-center gap-1 px-1 py-0.5"
          onKeyDown={(event) => event.stopPropagation()}
        >
          <Input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                addCustom()
              }
            }}
            placeholder={t('新建标签…')}
            aria-label={t('新建标签')}
            className="h-7 flex-1 border-border/70 bg-background/60 px-2 text-[11.5px]"
          />
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label={t('添加标签')}
            title={t('添加标签')}
            disabled={draft.trim().length === 0}
            onClick={addCustom}
          >
            <Plus className="size-3.5" />
          </Button>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
