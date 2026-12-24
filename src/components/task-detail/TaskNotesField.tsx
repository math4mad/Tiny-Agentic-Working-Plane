/**
 * 任务详情的备注字段：支持编辑与 Markdown 预览切换，偏好持久化在本地。
 */
import { useEffect, useState } from 'react'
import { Eye, PenLine } from 'lucide-react'
import { MarkdownView } from '@/components/MarkdownView'
import { Textarea } from '@/components/ui/textarea'
import { useT } from '@/i18n'
import { cn } from '@/lib/utils'

/** 备注展示模式。 */
type NotesMode = 'edit' | 'preview'

/** 备注模式本地持久化 key。 */
const NOTES_MODE_KEY = 'working-plane.notes.mode'

/** 读取上次保存的备注模式。 */
function readNotesMode(): NotesMode {
  try {
    return localStorage.getItem(NOTES_MODE_KEY) === 'preview' ? 'preview' : 'edit'
  } catch {
    return 'edit'
  }
}

/** 备注字段属性。 */
export interface TaskNotesFieldProps {
  /** 备注内容。 */
  value: string
  /** 输入变化。 */
  onChange: (value: string) => void
  /** 失焦时提交保存。 */
  onBlur: () => void
}

/** 备注字段：标题行含编辑 / 预览切换，预览使用 MarkdownView 渲染。 */
export function TaskNotesField({ value, onChange, onBlur }: TaskNotesFieldProps) {
  const { t } = useT()
  const [mode, setMode] = useState<NotesMode>(readNotesMode)

  useEffect(() => {
    try {
      localStorage.setItem(NOTES_MODE_KEY, mode)
    } catch {
      // 存储不可用时仅当前会话生效。
    }
  }, [mode])

  return (
    <div className="mt-5 flex flex-col gap-1.5">
      <div className="flex items-center gap-2">
        <span className="text-[10.5px] font-medium tracking-widest text-muted-foreground/80 uppercase">
          {t('备注')}
        </span>
        <div className="ml-auto flex items-center gap-0.5 rounded-md border border-border/80 bg-muted/40 p-0.5">
          <button
            type="button"
            onClick={() => setMode('edit')}
            title={t('编辑')}
            aria-label={t('编辑')}
            aria-pressed={mode === 'edit'}
            className={cn(
              'flex h-6 items-center gap-1 rounded px-1.5 text-[10.5px] font-medium transition-colors',
              mode === 'edit'
                ? 'bg-background text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <PenLine className="size-3" />
            {t('编辑')}
          </button>
          <button
            type="button"
            onClick={() => setMode('preview')}
            title={t('预览')}
            aria-label={t('预览')}
            aria-pressed={mode === 'preview'}
            className={cn(
              'flex h-6 items-center gap-1 rounded px-1.5 text-[10.5px] font-medium transition-colors',
              mode === 'preview'
                ? 'bg-background text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <Eye className="size-3" />
            {t('预览')}
          </button>
        </div>
      </div>

      {mode === 'edit' ? (
        <Textarea
          id="task-notes"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onBlur={onBlur}
          placeholder={t('补充上下文、验收标准或写回证据…')}
          aria-label={t('备注')}
          className="min-h-24 resize-none border-0 bg-transparent px-0 py-0 text-[13px] leading-5 shadow-none focus-visible:ring-0 dark:bg-transparent"
        />
      ) : (
        <div className="min-h-24 rounded-lg border border-border/60 bg-background/45 px-3 py-2">
          <MarkdownView markdown={value} className="text-[12.5px] leading-5" />
        </div>
      )}
    </div>
  )
}
