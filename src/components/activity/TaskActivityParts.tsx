/**
 * 任务协作区的小组件：小节标题、添加按钮、复制 URI、星级、提交行与时间轴节点颜色。
 */
import { useState, type ReactNode } from 'react'
import { Check, Link2, Pencil, Plus, Trash2 } from 'lucide-react'
import { actorEmoji, actorLabel, type Submission } from '@/domain/activity'
import { useT } from '@/i18n'
import { copyToClipboard } from '@/lib/taskLink'

/** 时间戳 → `MM-DD HH:mm`。 */
export function stamp(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  const pad = (value: number): string => String(value).padStart(2, '0')
  return `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

/** 小节标题：图标 + 名称 + 右侧操作。 */
export function SectionHeader({
  icon,
  title,
  action,
}: {
  icon: typeof Pencil
  title: string
  action?: ReactNode
}) {
  const Icon = icon
  return (
    <div className="flex items-center justify-between gap-2 pb-1">
      <span className="flex items-center gap-1.5 text-[12px] font-medium text-foreground/90">
        <Icon className="size-3.5 text-muted-foreground" />
        {title}
      </span>
      {action}
    </div>
  )
}

/** 虚线胶囊按钮，与草图里的「+ 添加」一致。 */
export function AddButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-0.5 rounded-full border border-dashed border-border px-2 py-0.5 text-[10.5px] text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground"
    >
      <Plus className="size-2.5" />
      {label}
    </button>
  )
}

/** 复制某条记录的 URI；图标按钮，成功短暂变勾。 */
export function CopyUriButton({ uri }: { uri: string }) {
  const { t } = useT()
  const [copied, setCopied] = useState(false)
  return (
    <button
      type="button"
      aria-label={t('复制 URI')}
      title={uri}
      onClick={(event) => {
        event.stopPropagation()
        void copyToClipboard(uri).then((ok) => {
          if (!ok) return
          setCopied(true)
          window.setTimeout(() => setCopied(false), 1200)
        })
      }}
      className="flex size-4.5 shrink-0 items-center justify-center rounded text-muted-foreground/40 transition-colors hover:bg-accent hover:text-foreground"
    >
      {copied ? <Check className="size-2.5 text-emerald-600" /> : <Link2 className="size-2.5" />}
    </button>
  )
}

/** 星级展示。 */
export function Stars({ rating }: { rating: number }) {
  return (
    <span className="shrink-0 text-[9.5px] tracking-tight text-amber-500">
      {'★'.repeat(rating)}
      <span className="text-muted-foreground/30">{'★'.repeat(Math.max(0, 5 - rating))}</span>
    </span>
  )
}

/** 提交行：压缩为一行，悬停展开机器与说明。 */
export function SubmissionRow({
  submission,
  uri,
  onDelete,
}: {
  submission: Submission
  uri: string
  onDelete: () => void
}) {
  const { t } = useT()
  return (
    <div className="group rounded-md px-1.5 py-1 transition-colors hover:bg-accent/45">
      <div className="flex min-w-0 items-center gap-1.5 text-[11.5px]">
        <span className="shrink-0">{actorEmoji(submission.actor)}</span>
        <span className="truncate font-medium">{actorLabel(submission.actor)}</span>
        {submission.hash.length > 0 && (
          <code className="max-w-24 shrink-0 truncate rounded bg-muted px-1 font-mono text-[10px] text-muted-foreground">
            {submission.hash}
          </code>
        )}
        <span className="ml-auto shrink-0 text-[10px] text-muted-foreground/80">
          {stamp(submission.createdAt)}
        </span>
        <CopyUriButton uri={uri} />
        <button
          type="button"
          aria-label={t('删除提交记录')}
          onClick={onDelete}
          className="flex size-4.5 shrink-0 items-center justify-center rounded text-muted-foreground/40 transition-colors hover:bg-destructive/10 hover:text-destructive"
        >
          <Trash2 className="size-2.5" />
        </button>
      </div>
      <div className="mt-0.5 hidden flex-wrap gap-x-2 text-[10px] text-muted-foreground/80 group-hover:flex">
        <span>
          {t('机器：{{value}}', {
            value: submission.machine.length > 0 ? submission.machine : t('未填写'),
          })}
        </span>
        {submission.note.length > 0 && (
          <span className="min-w-0 truncate">{t('说明：{{value}}', { value: submission.note })}</span>
        )}
      </div>
    </div>
  )
}

/** 时间轴节点的颜色。 */
export const TIMELINE_DOT: Record<string, string> = {
  created: 'bg-muted-foreground/40',
  memo: 'bg-primary/60',
  submission: 'bg-sky-500',
  review: 'bg-amber-500',
  completed: 'bg-emerald-500',
}
