/**
 * Chat 页面底部的 Terminal / Logs 面板：把 pi 运行状态与工具步骤转成终端风格日志。
 */
import { useMemo, useState } from 'react'
import { Check, ChevronDown, ChevronUp, Copy, Terminal } from 'lucide-react'
import type { AgentInfo } from '@/shared/agent'
import { useT, type TranslateFn } from '@/i18n'
import { copyToClipboard } from '@/lib/taskLink'
import { cn } from '@/lib/utils'
import type { AgentMessage } from '@/store/agentSlice'

/** 单条终端日志。 */
export interface TerminalLogLine {
  id: string
  kind: 'cmd' | 'info' | 'ok' | 'warn' | 'error'
  text: string
}

/** Terminal 面板属性。 */
export interface ChatTerminalPanelProps {
  messages: AgentMessage[]
  info: AgentInfo | null
  sending: boolean
  statusText: string | null
  canUse: boolean
}

/** 根据当前对话与运行状态拼出终端日志（最多保留最近 120 行）。 */
function buildLogLines(
  messages: AgentMessage[],
  info: AgentInfo | null,
  sending: boolean,
  statusText: string | null,
  canUse: boolean,
  t: TranslateFn,
): TerminalLogLine[] {
  const lines: TerminalLogLine[] = []
  const push = (kind: TerminalLogLine['kind'], text: string): void => {
    lines.push({ id: `${kind}-${lines.length}`, kind, text })
  }

  push('cmd', `$ pi --mode rpc${info?.model ? ` --model ${info.model}` : ''}`)
  if (!canUse) {
    push('warn', t('常驻 Agent 仅在 TinyJS 桌面端可用'))
  } else if (info === null) {
    push('info', t('正在检测 pi 运行时…'))
  } else if (!info.installed) {
    push('error', t('未检测到 pi CLI，请先安装并确保在 PATH 中'))
  } else {
    push('ok', `pi ${info.version ?? ''} · ${t('已就绪')}`)
    if (info.cwd.length > 0) push('info', `cwd ${info.cwd}`)
    push(
      'info',
      info.sessionId !== null ? `session ${info.sessionId.slice(0, 8)}` : 'session new',
    )
    if (info.loggedIn === false) push('warn', t('未检测到 ~/.pi/agent/auth.json 登录凭证'))
  }

  for (const message of messages) {
    const firstLine = message.text.split('\n').find((line) => line.trim().length > 0) ?? ''
    if (message.role === 'user') {
      if (firstLine.trim().length > 0) push('cmd', `❯ ${firstLine.trim().slice(0, 140)}`)
      continue
    }
    for (const [index, tool] of message.tools.entries()) {
      const prefix = tool.status === 'start' ? '›' : tool.status === 'end' ? '✓' : '✗'
      const kind = tool.status === 'end' ? 'ok' : tool.status === 'error' ? 'error' : 'info'
      push(kind, `${prefix} ${tool.name}${tool.summary.length > 0 ? ` · ${tool.summary}` : ''} #${index + 1}`)
    }
    if (firstLine.trim().length > 0) push('ok', `[reply] ${firstLine.trim().slice(0, 140)}`)
    if (message.error !== null) push('error', message.error)
  }
  if (sending && statusText !== null) push('info', `… ${statusText}`)
  return lines.slice(-120)
}

/** 终端样式日志面板，支持复制与折叠。 */
export function ChatTerminalPanel({
  messages,
  info,
  sending,
  statusText,
  canUse,
}: ChatTerminalPanelProps) {
  const { t } = useT()
  const [collapsed, setCollapsed] = useState(false)
  const [copied, setCopied] = useState(false)
  const lines = useMemo(
    () => buildLogLines(messages, info, sending, statusText, canUse, t),
    [messages, info, sending, statusText, canUse, t],
  )

  const copyLogs = (): void => {
    void copyToClipboard(lines.map((line) => line.text).join('\n')).then((ok) => {
      if (!ok) return
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    })
  }

  return (
    <div className="shrink-0 border-t border-border/70 bg-card/45">
      <div className="flex h-8 shrink-0 items-center gap-1.5 px-4 text-[11px]">
        <Terminal className="size-3.5 text-primary/80" />
        <span className="font-medium">Terminal / Logs</span>
        <span className="ml-1 font-mono text-[10px] text-muted-foreground/70">
          {lines.length} lines
        </span>
        <div className="ml-auto flex items-center gap-0.5">
          <button
            type="button"
            aria-label={t('复制日志')}
            title={t('复制日志')}
            onClick={copyLogs}
            className="flex size-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            {copied ? <Check className="size-3 text-emerald-600" /> : <Copy className="size-3" />}
          </button>
          <button
            type="button"
            aria-label={collapsed ? t('展开日志') : t('折叠日志')}
            title={collapsed ? t('展开') : t('折叠')}
            onClick={() => setCollapsed((value) => !value)}
            className="flex size-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            {collapsed ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
          </button>
        </div>
      </div>
      {!collapsed && (
        <div className="h-[118px] overflow-y-auto border-t border-border/50 bg-foreground/[0.025] px-4 py-2 font-mono text-[10.5px] leading-4 dark:bg-black/15">
          {lines.map((line) => (
            <p
              key={line.id}
              className={cn(
                'break-all whitespace-pre-wrap',
                line.kind === 'cmd' && 'text-primary',
                line.kind === 'info' && 'text-muted-foreground',
                line.kind === 'ok' && 'text-emerald-600 dark:text-emerald-400',
                line.kind === 'warn' && 'text-amber-600 dark:text-amber-400',
                line.kind === 'error' && 'text-destructive',
              )}
            >
              {line.text}
            </p>
          ))}
        </div>
      )}
    </div>
  )
}
