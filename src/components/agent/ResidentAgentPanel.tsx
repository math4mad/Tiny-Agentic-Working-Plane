/**
 * 常驻 Agent 对话面板（右下角浮动卡片）。
 *
 * 参照 Tiny-Todo 的 DockAgent / AssistantPanel：顶部显示 pi 状态与快捷操作，
 * 中间是流式回答、工具步骤与确认卡片，底部是输入框；⌘J 可从任意页面唤起。
 */
import { useEffect, useRef, useState } from 'react'
import {
  Bot,
  Loader2,
  RefreshCw,
  RotateCcw,
  Send,
  Settings,
  ShieldAlert,
  Sparkles,
  Square,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { canUseResidentAgent } from '@/api/agent'
import { useT } from '@/i18n'
import { AGENT_POLICY_META } from '@/shared/agent'
import { cn } from '@/lib/utils'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { agentActions } from '@/store/agentSlice'
import { uiActions } from '@/store/uiSlice'
import { AgentMessageItem } from './AgentMessageItem'

/** 空状态下的示例提问；点击后填入输入框。 */
const SUGGESTIONS = [
  '看看今天要做的任务，按优先级帮我排一下',
  '总结当前工作区的任务进展和未完成项',
  '检查 Stage 文档，告诉我最近的进展',
] as const

/** 常驻 Agent 浮动面板。 */
export function ResidentAgentPanel() {
  const { t, tText } = useT()
  const dispatch = useAppDispatch()
  const panelOpen = useAppSelector((state) => state.agent.panelOpen)
  const info = useAppSelector((state) => state.agent.info)
  const infoLoading = useAppSelector((state) => state.agent.infoLoading)
  const infoError = useAppSelector((state) => state.agent.infoError)
  const sending = useAppSelector((state) => state.agent.sending)
  const statusText = useAppSelector((state) => state.agent.statusText)
  const messages = useAppSelector((state) => state.agent.messages)
  const permission = useAppSelector((state) => state.agent.permission)
  const notice = useAppSelector((state) => state.agent.notice)

  const [draft, setDraft] = useState('')
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const inputRef = useRef<HTMLTextAreaElement | null>(null)

  // 打开面板时静默刷新一次状态（pi 探测 / 会话指针）。
  useEffect(() => {
    if (panelOpen) dispatch(agentActions.infoRequested({ silent: true }))
  }, [dispatch, panelOpen])

  // 新消息 / 流式增量 / 确认卡片出现时滚到底部。
  useEffect(() => {
    if (!panelOpen) return
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [panelOpen, messages, permission, sending])

  // 输入框随内容自动增高。
  useEffect(() => {
    const el = inputRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`
  }, [draft, panelOpen])

  if (!panelOpen) return null

  const installed = info?.installed ?? true
  const ready = canUseResidentAgent && installed
  const policy = info?.policy ?? 'confirm'
  const policyLabel = AGENT_POLICY_META[policy].label
  const canSend = ready && draft.trim().length > 0 && !sending

  const submit = (): void => {
    const text = draft.trim()
    if (!text || !ready || sending) return
    setDraft('')
    dispatch(agentActions.sendRequested({ text }))
  }

  const pickSuggestion = (prompt: string): void => {
    setDraft(prompt)
    requestAnimationFrame(() => {
      inputRef.current?.focus()
      inputRef.current?.setSelectionRange(prompt.length, prompt.length)
    })
  }

  const statusDotClass = sending
    ? 'bg-amber-500 animate-pulse'
    : !canUseResidentAgent
      ? 'bg-muted-foreground/40'
      : installed
        ? 'bg-emerald-500'
        : 'bg-destructive'

  const footerHint = !canUseResidentAgent
    ? t('常驻 Agent 仅在 TinyJS 桌面端可用')
    : info !== null && !info.installed
      ? t('未检测到 pi CLI，请先安装并确保在 PATH 中')
      : info?.loggedIn === false
        ? t('未检测到 pi 登录凭证（~/.pi/agent/auth.json），可能无法调用模型')
        : t('Enter 发送 · Shift+Enter 换行 · 会话由 pi 持久化')

  return (
    <div
      role="dialog"
      aria-label={t('常驻 Agent')}
      className="fixed right-4 bottom-4 z-40 flex h-[min(72vh,620px)] w-[min(94vw,400px)] flex-col overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-2xl"
    >
      <header className="flex shrink-0 items-center gap-2 border-b border-border/70 px-3 py-2.5">
        <div className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary/12 text-primary">
          <Bot className="size-4" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="text-[13px] font-semibold">{t('常驻 Agent')}</span>
            <span className="rounded-full bg-muted px-1.5 py-px text-[10px] text-muted-foreground">
              {tText(policyLabel)}
            </span>
          </div>
          <div className="mt-0.5 flex items-center gap-1.5 text-[10.5px] text-muted-foreground">
            <span className={cn('size-1.5 shrink-0 rounded-full', statusDotClass)} />
            <span className="truncate">
              pi{info?.version ? ` ${info.version}` : ''}
              {sending
                ? ` · ${t('回答中')}`
                : info?.running
                  ? ` · ${t('已连接')}`
                  : ` · ${t('待命')}`}
            </span>
          </div>
        </div>
        <div className="ml-auto flex items-center gap-0.5">
          <Button
            variant="ghost"
            size="icon-xs"
            title={t('刷新状态')}
            aria-label={t('刷新状态')}
            disabled={!canUseResidentAgent || infoLoading}
            onClick={() => dispatch(agentActions.infoRequested({}))}
          >
            <RefreshCw className={cn('size-3', infoLoading && 'animate-spin')} />
          </Button>
          <Button
            variant="ghost"
            size="icon-xs"
            title={t('新会话')}
            aria-label={t('新会话')}
            disabled={!canUseResidentAgent || sending || messages.length === 0}
            onClick={() => dispatch(agentActions.resetRequested())}
          >
            <RotateCcw className="size-3" />
          </Button>
          <Button
            variant="ghost"
            size="icon-xs"
            title={t('常驻 Agent 设置')}
            aria-label={t('常驻 Agent 设置')}
            onClick={() => dispatch(uiActions.settingsOpened('resident'))}
          >
            <Settings className="size-3" />
          </Button>
          <Button
            variant="ghost"
            size="icon-xs"
            title={t('关闭')}
            aria-label={t('关闭常驻 Agent')}
            onClick={() => dispatch(agentActions.panelClosed())}
          >
            <X className="size-3" />
          </Button>
        </div>
      </header>

      <div
        ref={scrollRef}
        className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain px-3 py-3"
      >
        {messages.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 px-3 text-center">
            <div className="flex size-10 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <Bot className="size-5" />
            </div>
            <p className="text-[12.5px] font-medium">{t('pi 常驻助手随时待命')}</p>
            <p className="max-w-64 text-[11px] leading-relaxed text-muted-foreground">
              {t('可以帮你查看与整理任务、读写协作记录，或通过内置 MCP 操作当前工作区。')}
            </p>
            <div className="mt-1 flex w-full flex-col gap-1.5">
              {SUGGESTIONS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => pickSuggestion(t(prompt))}
                  className="flex items-start gap-1.5 rounded-xl border border-border/70 bg-muted/25 px-2.5 py-1.5 text-left text-[11.5px] leading-4 text-foreground/80 transition-colors hover:bg-accent/60"
                >
                  <Sparkles className="mt-px size-3 shrink-0 text-primary/80" />
                  <span>{t(prompt)}</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((message) => <AgentMessageItem key={message.id} message={message} />)
        )}
      </div>

      {permission !== null && (
        <div className="mx-3 mb-2 shrink-0 rounded-xl border border-amber-500/40 bg-amber-500/10 p-2.5">
          <div className="flex items-center gap-1.5 text-[12px] font-medium">
            <ShieldAlert className="size-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
            <span className="min-w-0 truncate">{permission.title}</span>
          </div>
          {permission.message.length > 0 && (
            <pre className="mt-1 max-h-24 overflow-auto rounded-md bg-background/60 px-2 py-1 font-mono text-[10.5px] leading-4 break-all whitespace-pre-wrap text-foreground/80">
              {permission.message}
            </pre>
          )}
          <div className="mt-2 flex items-center justify-end gap-1.5">
            <Button
              variant="outline"
              size="xs"
              onClick={() =>
                dispatch(
                  agentActions.respondRequested({
                    requestId: permission.requestId,
                    allow: false,
                  }),
                )
              }
            >
              {t('拒绝')}
            </Button>
            <Button
              size="xs"
              onClick={() =>
                dispatch(
                  agentActions.respondRequested({
                    requestId: permission.requestId,
                    allow: true,
                  }),
                )
              }
            >
              {t('允许')}
            </Button>
          </div>
        </div>
      )}

      {notice !== null && (
        <p className="mx-3 mb-2 shrink-0 rounded-lg bg-destructive/10 px-2.5 py-1.5 text-[11px] text-destructive">
          {tText(notice)}
        </p>
      )}
      {infoError !== null && info === null && (
        <p className="mx-3 mb-2 shrink-0 rounded-lg bg-destructive/10 px-2.5 py-1.5 text-[11px] text-destructive">
          {tText(infoError)}
        </p>
      )}

      <div className="shrink-0 border-t border-border/70 bg-card/95 px-3 pt-2.5 pb-2">
        {statusText !== null && sending && (
          <div className="mb-1.5 flex items-center gap-1.5 text-[10.5px] text-muted-foreground">
            <Loader2 className="size-2.5 animate-spin" />
            {statusText}
          </div>
        )}
        <div className="flex items-end gap-1.5 rounded-xl border border-border/80 bg-background/60 px-2 py-1.5 focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/30">
          <textarea
            ref={inputRef}
            rows={1}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault()
                submit()
              }
            }}
            placeholder={ready ? t('给 pi 发消息…') : t('常驻 Agent 不可用')}
            aria-label={t('给常驻 Agent 发消息')}
            disabled={!ready}
            className="max-h-[120px] min-h-5 min-w-0 flex-1 resize-none bg-transparent text-[12.5px] leading-5 outline-none placeholder:text-muted-foreground/60 disabled:cursor-not-allowed"
          />
          {sending ? (
            <Button
              size="icon-xs"
              variant="outline"
              title={t('停止')}
              aria-label={t('停止运行')}
              onClick={() => dispatch(agentActions.stopRequested())}
            >
              <Square className="size-3" />
            </Button>
          ) : (
            <Button
              size="icon-xs"
              title={t('发送')}
              aria-label={t('发送')}
              disabled={!canSend}
              onClick={submit}
            >
              <Send className="size-3" />
            </Button>
          )}
        </div>
        <p className="mt-1.5 text-[10px] leading-4 text-muted-foreground/80">{footerHint}</p>
      </div>
    </div>
  )
}
