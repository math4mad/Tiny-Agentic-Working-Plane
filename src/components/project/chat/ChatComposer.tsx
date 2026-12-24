/**
 * Chat 页面的输入投放区：大圆角虚线框、任务 / 项目 / 文档标签与消息输入。
 */
import { useRef, useState, type DragEvent } from 'react'
import {
  FileText,
  FolderGit2,
  Loader2,
  MousePointer2,
  Plus,
  Send,
  Square,
  X,
} from 'lucide-react'
import type { Task } from '@/domain/task'
import { useT } from '@/i18n'
import { cn } from '@/lib/utils'

/** 输入投放区属性。 */
export interface ChatComposerProps {
  /** 当前项目名，显示为仓库上下文档。 */
  projectName: string
  /** 已拖入或添加的关联任务。 */
  attachedTasks: Task[]
  /** 输入框草稿。 */
  draft: string
  /** 常驻 Agent 是否可用（桌面端且已安装 pi）。 */
  ready: boolean
  /** 是否正在运行某一轮回答。 */
  sending: boolean
  /** 当前运行状态文案。 */
  statusText: string | null
  /** 底部说明文案。 */
  footerHint: string
  /** 更新草稿。 */
  onDraftChange: (value: string) => void
  /** 关联一个任务（按 id 去重）。 */
  onAttachTask: (id: string) => void
  /** 移除关联任务。 */
  onDetachTask: (id: string) => void
  /** 发送消息。 */
  onSubmit: () => void
  /** 停止当前运行。 */
  onStop: () => void
  /** 通知右侧切换 / 定位到 Tasks 列表。 */
  onShowTasks: () => void
}

/** 输入投放区：支持拖拽任务卡片、点击添加任务、Enter 发送。 */
export function ChatComposer({
  projectName,
  attachedTasks,
  draft,
  ready,
  sending,
  statusText,
  footerHint,
  onDraftChange,
  onAttachTask,
  onDetachTask,
  onSubmit,
  onStop,
  onShowTasks,
}: ChatComposerProps) {
  const { t } = useT()
  const [dragOver, setDragOver] = useState(false)
  const inputRef = useRef<HTMLTextAreaElement | null>(null)

  const handleDrop = (event: DragEvent<HTMLDivElement>): void => {
    event.preventDefault()
    setDragOver(false)
    const id =
      event.dataTransfer.getData('text/task-id') || event.dataTransfer.getData('text/plain')
    if (id.length === 0) return
    onAttachTask(id)
    requestAnimationFrame(() => inputRef.current?.focus())
  }

  const canSend = ready && !sending && (draft.trim().length > 0 || attachedTasks.length > 0)

  return (
    <div className="shrink-0 px-4 pt-1 pb-3">
      <div className="relative">
        <div className="pointer-events-none absolute -top-7 right-4 z-10 hidden items-center gap-1 rounded-xl border border-dashed border-primary/40 bg-card px-2 py-0.5 text-[10px] text-primary/85 shadow-xs sm:flex">
          <MousePointer2 className="size-3" />
          {t('拖入即可开始任务')}
          <svg
            viewBox="0 0 28 18"
            aria-hidden="true"
            className="size-5 text-primary/60"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.2"
            strokeDasharray="2 2"
          >
            <path d="M2 2c7 1 13 4 20 13" />
            <path d="M18 13l4 2-1-4" strokeDasharray="0" />
          </svg>
        </div>

        <div
          onDragOver={(event) => {
            if (!ready) return
            event.preventDefault()
            event.dataTransfer.dropEffect = 'copy'
            setDragOver(true)
          }}
          onDragLeave={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node)) setDragOver(false)
          }}
          onDrop={handleDrop}
          className={cn(
            'rounded-[22px] border-2 border-dashed bg-card/55 p-2.5 transition-all',
            dragOver
              ? 'border-primary/70 bg-primary/8 ring-4 ring-primary/10'
              : 'border-border/80 hover:border-primary/35 focus-within:border-primary/55 focus-within:bg-card/80 focus-within:ring-4 focus-within:ring-primary/8',
          )}
        >
          <div className="flex flex-wrap items-center gap-1.5 px-0.5">
            <span className="inline-flex h-6 items-center gap-1 rounded-lg border border-border/80 bg-background/70 px-2 text-[10.5px] text-muted-foreground">
              <FolderGit2 className="size-3 text-primary/70" />
              Repo: <span className="max-w-28 truncate">{projectName}</span>
            </span>
            <span className="inline-flex h-6 items-center gap-1 rounded-lg border border-border/80 bg-background/70 px-2 text-[10.5px] text-muted-foreground">
              <FileText className="size-3 text-primary/70" />
              Docs
            </span>
            {attachedTasks.map((task) => (
              <span
                key={task.id}
                className="inline-flex h-6 max-w-48 items-center gap-1 rounded-lg border border-primary/30 bg-primary/10 px-2 text-[10.5px] font-medium text-primary"
              >
                <span className="size-1.5 shrink-0 rounded-full bg-primary" />
                <span className="truncate">Task · {task.title}</span>
                <button
                  type="button"
                  aria-label={t('移除关联任务 {{title}}', { title: task.title })}
                  title={t('移除')}
                  onClick={() => onDetachTask(task.id)}
                  className="ml-0.5 flex size-3.5 shrink-0 items-center justify-center rounded hover:bg-primary/15"
                >
                  <X className="size-2.5" />
                </button>
              </span>
            ))}
            <button
              type="button"
              onClick={onShowTasks}
              className="inline-flex h-6 items-center gap-1 rounded-lg border border-dashed border-border/80 px-2 text-[10.5px] text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground"
            >
              <Plus className="size-3" />
              Add
            </button>
          </div>

          <div className="mt-2 flex items-end gap-1.5 rounded-2xl bg-background/55 px-2.5 py-1.5">
            <textarea
              ref={inputRef}
              rows={1}
              value={draft}
              onChange={(event) => onDraftChange(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                  event.preventDefault()
                  if (canSend) onSubmit()
                }
              }}
              placeholder={
                ready
                  ? 'Type message or drop task card here...'
                  : t('常驻 Agent 仅在 TinyJS 桌面端可用')
              }
              aria-label={t('给 pi 发消息')}
              disabled={!ready}
              className="max-h-[110px] min-h-5 min-w-0 flex-1 resize-none bg-transparent text-[12.5px] leading-5 outline-none placeholder:text-muted-foreground/55 disabled:cursor-not-allowed"
            />
            {sending ? (
              <button
                type="button"
                aria-label={t('停止运行')}
                title={t('停止')}
                onClick={onStop}
                className="flex size-7 shrink-0 items-center justify-center rounded-xl border border-border/80 bg-card text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                <Square className="size-3" />
              </button>
            ) : (
              <button
                type="button"
                aria-label={t('发送')}
                title={t('发送')}
                disabled={!canSend}
                onClick={onSubmit}
                className="flex size-7 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-xs transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Send className="size-3" />
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="mt-1.5 flex items-center gap-2 px-1 text-[10px] leading-4 text-muted-foreground/80">
        {sending && statusText !== null && (
          <span className="flex min-w-0 items-center gap-1 text-muted-foreground">
            <Loader2 className="size-2.5 shrink-0 animate-spin" />
            <span className="truncate">{statusText}</span>
          </span>
        )}
        <span className="ml-auto truncate">{footerHint}</span>
      </div>
    </div>
  )
}
