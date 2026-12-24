/**
 * 常驻 Agent 面板里的单条消息：用户气泡、助手 Markdown 回答、工具步骤与错误。
 */
import { AlertCircle, Bot, Check, Loader2, X } from 'lucide-react'
import { MarkdownView } from '@/components/MarkdownView'
import { useT } from '@/i18n'
import type { AgentToolStep } from '@/shared/agent'
import type { AgentMessage } from '@/store/agentSlice'

/** 单条消息组件属性。 */
export interface AgentMessageItemProps {
  message: AgentMessage
}

/** 工具执行步骤行：开始 / 结束 / 出错三种状态。 */
function ToolStepRow({ tool }: { tool: AgentToolStep }) {
  return (
    <div className="flex min-w-0 items-center gap-1.5 text-[10.5px] text-muted-foreground">
      {tool.status === 'start' && <Loader2 className="size-2.5 shrink-0 animate-spin text-primary" />}
      {tool.status === 'end' && <Check className="size-2.5 shrink-0 text-emerald-500" />}
      {tool.status === 'error' && <X className="size-2.5 shrink-0 text-destructive" />}
      <span className="shrink-0 font-mono text-foreground/80">{tool.name}</span>
      {tool.summary.length > 0 && <span className="truncate opacity-70">{tool.summary}</span>}
    </div>
  )
}

/** 渲染一条对话消息。 */
export function AgentMessageItem({ message }: AgentMessageItemProps) {
  const { t } = useT()
  if (message.role === 'user') {
    return (
      <div className="flex justify-end">
        <div className="max-w-[86%] rounded-2xl rounded-br-md bg-primary px-3 py-2 text-[12.5px] leading-5 whitespace-pre-wrap text-primary-foreground shadow-sm">
          {message.text}
        </div>
      </div>
    )
  }

  const hasText = message.text.trim().length > 0
  const thinking = message.pending && !hasText && message.tools.length === 0

  return (
    <div className="flex items-start gap-2">
      <div className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-lg bg-primary/12 text-primary">
        <Bot className="size-3.5" />
      </div>
      <div className="min-w-0 flex-1 space-y-1.5">
        {hasText && (
          <div className="rounded-2xl rounded-tl-md border border-border/70 bg-card/80 px-3 py-2 shadow-xs">
            <MarkdownView markdown={message.text} className="text-[12.5px] leading-5" />
          </div>
        )}
        {thinking && (
          <div className="flex items-center gap-1.5 rounded-2xl rounded-tl-md border border-border/70 bg-card/80 px-3 py-2 text-[12px] text-muted-foreground">
            <Loader2 className="size-3 animate-spin" />
            {t('思考中…')}
          </div>
        )}
        {message.tools.length > 0 && (
          <div className="flex flex-col gap-1 rounded-xl border border-border/60 bg-muted/30 px-2 py-1.5">
            {message.tools.map((tool, index) => (
              <ToolStepRow key={`${tool.name}-${tool.summary}-${index}`} tool={tool} />
            ))}
          </div>
        )}
        {message.pending && hasText && (
          <div className="flex items-center gap-1.5 pl-0.5 text-[10.5px] text-muted-foreground">
            <Loader2 className="size-2.5 animate-spin" />
            {t('正在生成…')}
          </div>
        )}
        {message.error !== null && (
          <div className="flex items-start gap-1.5 rounded-xl border border-destructive/30 bg-destructive/8 px-2.5 py-2 text-[11.5px] leading-4 text-destructive">
            <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
            <span className="break-words">{message.error}</span>
          </div>
        )}
      </div>
    </div>
  )
}
