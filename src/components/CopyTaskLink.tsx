/**
 * 任务卡上的「复制 Markdown 链接」图标按钮。
 */
import { useState } from 'react'
import { Check, Link2 } from 'lucide-react'
import type { Task } from '@/domain/task'
import { useT } from '@/i18n'
import { copyToClipboard, taskMarkdownLink } from '@/lib/taskLink'
import { cn } from '@/lib/utils'

/** 复制按钮属性。 */
export interface CopyTaskLinkProps {
  task: Task
  workspaceId: string
  className?: string
}

/** 复制 `[标题](workingplane://workspace/<workspaceId>/task/<id>)`，短暂显示完成态。 */
export function CopyTaskLink({ task, workspaceId, className }: CopyTaskLinkProps) {
  const [copied, setCopied] = useState(false)
  const { t } = useT()

  return (
    <button
      type="button"
      aria-label={t('复制任务链接 {{title}}', { title: task.title })}
      title={t('复制 Markdown 链接')}
      onClick={(event) => {
        event.stopPropagation()
        void copyToClipboard(taskMarkdownLink(task, workspaceId)).then((ok) => {
          if (!ok) return
          setCopied(true)
          window.setTimeout(() => setCopied(false), 1500)
        })
      }}
      className={cn(
        'flex size-6 shrink-0 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-accent hover:text-foreground',
        className,
      )}
    >
      {copied ? <Check className="size-3.5 text-emerald-600" /> : <Link2 className="size-3.5" />}
    </button>
  )
}
