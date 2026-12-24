/**
 * Project 视图的 Chat 页签：中间消息流 + 拖拽投放输入区 + 终端日志，右侧 Proposals / Tasks 栏。
 *
 * 只改变界面，消息发送、流式回答、工具步骤与确认门仍复用现有常驻 Agent（pi RPC）状态与 action。
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Bot,
  CircleCheck,
  Loader2,
  MessageSquare,
  RefreshCw,
  RotateCcw,
  Settings,
  Sparkles,
} from 'lucide-react'
import { canUseResidentAgent } from '@/api/agent'
import { AgentMessageItem } from '@/components/agent/AgentMessageItem'
import { Button } from '@/components/ui/button'
import { ChatComposer } from '@/components/project/chat/ChatComposer'
import { ChatPermissionCard } from '@/components/project/chat/ChatPermissionCard'
import { ChatTaskRail, type ChatRailTab } from '@/components/project/chat/ChatTaskRail'
import { ChatTerminalPanel } from '@/components/project/chat/ChatTerminalPanel'
import type { Task } from '@/domain/task'
import type { Project } from '@/domain/workspace'
import { STATUS_META } from '@/lib/taskMeta'
import { taskUri } from '@/lib/taskLink'
import { cn } from '@/lib/utils'
import { useT, type Lang, type TranslateFn } from '@/i18n'
import { AGENT_POLICY_META } from '@/shared/agent'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { agentActions } from '@/store/agentSlice'
import { uiActions } from '@/store/uiSlice'
import { selectWorkspaceId } from '@/store/workspaceSelectors'

/** Chat 页签属性。 */
export interface ProjectChatPanelProps {
  /** 当前项目。 */
  project: Project
  /** 所属 Area 名称。 */
  areaName: string
  /** 项目内任务列表（用于右侧任务卡与输入区关联）。 */
  tasks: Task[]
  /** 去 Board 看板新建任务。 */
  onSwitchBoard: () => void
}

/** 空状态快捷提问。 */
const SUGGESTIONS = [
  '总结这个项目的进展与阻塞项',
  '根据当前任务卡给出下一步实施建议',
  '检查本项目相关文件并整理待办',
] as const

/** 把当前草稿与关联任务拼成发送给 pi 的文本（任务附 URI 便于 Agent 调用 MCP）。 */
function composeMessage(
  text: string,
  attachedTasks: Task[],
  workspaceId: string,
  t: TranslateFn,
  statusLabel: (status: Task['status']) => string,
): string {
  const trimmed = text.trim()
  if (attachedTasks.length === 0) return trimmed
  const lines = [t('关联任务：')]
  for (const task of attachedTasks) {
    lines.push(
      `- ${task.title}（${taskUri(workspaceId, task.id)}，${t('状态')}：${statusLabel(task.status)}）`,
    )
  }
  lines.push('')
  lines.push(trimmed.length > 0 ? trimmed : t('请开始处理这些任务卡。'))
  return lines.join('\n')
}

/** 当前日期短标签（不依赖 Intl，兼容各主题）。 */
function sessionDateLabel(lang: Lang): string {
  const now = new Date()
  if (lang === 'en') {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
    return `${months[now.getMonth()]} ${now.getDate()}`
  }
  return `${now.getMonth() + 1}月${now.getDate()}日`
}

/** Project 视图的 Chat 页面。 */
export function ProjectChatPanel({
  project,
  areaName,
  tasks,
  onSwitchBoard,
}: ProjectChatPanelProps) {
  const { lang, t, tText } = useT()
  const dispatch = useAppDispatch()
  const workspaceId = useAppSelector(selectWorkspaceId)
  const info = useAppSelector((state) => state.agent.info)
  const infoLoading = useAppSelector((state) => state.agent.infoLoading)
  const infoError = useAppSelector((state) => state.agent.infoError)
  const sending = useAppSelector((state) => state.agent.sending)
  const statusText = useAppSelector((state) => state.agent.statusText)
  const messages = useAppSelector((state) => state.agent.messages)
  const permission = useAppSelector((state) => state.agent.permission)
  const notice = useAppSelector((state) => state.agent.notice)

  const [draft, setDraft] = useState('')
  const [attachedTaskIds, setAttachedTaskIds] = useState<string[]>([])
  const [railTab, setRailTab] = useState<ChatRailTab>('proposals')
  const scrollRef = useRef<HTMLDivElement | null>(null)

  // 进入 Chat 页签时刷新一次 pi 状态（与浮动面板一致）。
  useEffect(() => {
    dispatch(agentActions.infoRequested({ silent: true }))
  }, [dispatch])

  // 新消息 / 流式增量 / 确认卡片出现时滚到底部。
  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [messages, permission, sending])

  const attachedTasks = useMemo(
    () =>
      attachedTaskIds
        .map((id) => tasks.find((task) => task.id === id))
        .filter((task): task is Task => task !== undefined),
    [attachedTaskIds, tasks],
  )

  const installed = info?.installed ?? true
  const ready = canUseResidentAgent && installed
  const policy = info?.policy ?? 'confirm'
  const policyLabel = AGENT_POLICY_META[policy].label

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

  const attachTask = (id: string): void => {
    if (!tasks.some((task) => task.id === id)) return
    setAttachedTaskIds((current) => (current.includes(id) ? current : [...current, id]))
  }

  const detachTask = (id: string): void => {
    setAttachedTaskIds((current) => current.filter((item) => item !== id))
  }

  const submit = (): void => {
    if (!ready || sending) return
    const text = draft.trim()
    if (text.length === 0 && attachedTasks.length === 0) return
    dispatch(
      agentActions.sendRequested({
        text: composeMessage(text, attachedTasks, workspaceId, t, (status) =>
          tText(STATUS_META[status].label),
        ),
      }),
    )
    setDraft('')
    setAttachedTaskIds([])
  }

  return (
    <section className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <div className="flex h-10 shrink-0 items-center gap-2 border-b border-border/70 px-4">
            <MessageSquare className="size-3.5 text-primary/80" />
            <span className="text-[12.5px] font-semibold">{t('Chat / Session')}</span>
            <span className="rounded-full bg-muted px-1.5 py-px text-[10px] text-muted-foreground">
              {tText(policyLabel)}
            </span>
            <span className="ml-1 flex min-w-0 items-center gap-1.5 text-[10.5px] text-muted-foreground">
              <span className={cn('size-1.5 shrink-0 rounded-full', statusDotClass)} />
              <span className="truncate">
                pi{info?.version ? ` ${info.version}` : ''}
                {sending
                  ? ` · ${t('回答中')}`
                  : info?.running
                    ? ` · ${t('已连接')}`
                    : ` · ${t('待命')}`}
              </span>
            </span>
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
            </div>
          </div>

          <div
            ref={scrollRef}
            className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain px-5 py-4"
          >
            {messages.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-2 px-4 text-center">
                <div className="flex size-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                  <Bot className="size-5" />
                </div>
                <p className="text-[13px] font-medium">{t('开始一段项目对话')}</p>
                <p className="max-w-72 text-[11.5px] leading-5 text-muted-foreground">
                  {t('直接输入消息，或把右侧任务卡拖入下方投放区；pi 会读取任务上下文并执行工具完成实施与写回。')}
                </p>
                <div className="mt-1 flex w-full max-w-80 flex-col gap-1.5">
                  {SUGGESTIONS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => setDraft(t(prompt))}
                      className="flex items-start gap-1.5 rounded-xl border border-border/70 bg-muted/25 px-2.5 py-1.5 text-left text-[11.5px] leading-4 text-foreground/80 transition-colors hover:bg-accent/60"
                    >
                      <Sparkles className="mt-px size-3 shrink-0 text-primary/80" />
                      <span>{t(prompt)}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <>
                <div className="flex items-center gap-2 text-[10px] text-muted-foreground/60">
                  <span className="h-px flex-1 bg-border/70" />
                  {sessionDateLabel(lang)}
                  <span className="h-px flex-1 bg-border/70" />
                </div>
                {messages.map((message) => (
                  <AgentMessageItem key={message.id} message={message} />
                ))}
              </>
            )}
          </div>

          {permission !== null && (
            <ChatPermissionCard
              permission={permission}
              onRespond={(requestId, allow) =>
                dispatch(agentActions.respondRequested({ requestId, allow }))
              }
            />
          )}

          {notice !== null && (
            <p className="mx-4 mb-2 shrink-0 rounded-lg bg-destructive/10 px-2.5 py-1.5 text-[11px] text-destructive">
              {tText(notice)}
            </p>
          )}
          {infoError !== null && info === null && canUseResidentAgent && (
            <p className="mx-4 mb-2 shrink-0 rounded-lg bg-destructive/10 px-2.5 py-1.5 text-[11px] text-destructive">
              {tText(infoError)}
            </p>
          )}

          <ChatComposer
            projectName={project.name}
            attachedTasks={attachedTasks}
            draft={draft}
            ready={ready}
            sending={sending}
            statusText={statusText}
            footerHint={footerHint}
            onDraftChange={setDraft}
            onAttachTask={attachTask}
            onDetachTask={detachTask}
            onSubmit={submit}
            onStop={() => dispatch(agentActions.stopRequested())}
            onShowTasks={() => setRailTab('tasks')}
          />

          <ChatTerminalPanel
            messages={messages}
            info={info}
            sending={sending}
            statusText={statusText}
            canUse={canUseResidentAgent}
          />
        </div>

        <ChatTaskRail
          projectName={project.name}
          areaName={areaName}
          tasks={tasks}
          activeTab={railTab}
          onTabChange={setRailTab}
          onAttachTask={attachTask}
          onSwitchBoard={onSwitchBoard}
          agentVersion={info?.version ?? null}
          agentRunning={sending || info?.running === true}
        />
      </div>

      <footer className="flex h-8 shrink-0 items-center gap-3 border-t border-border/70 bg-card/55 px-4 text-[10px] text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="size-1.5 rounded-full bg-emerald-500" />
          Local Service · pi
        </span>
        <span className="h-3 w-px bg-border/80" aria-hidden="true" />
        <span className="flex items-center gap-1">
          <CircleCheck className="size-3 text-emerald-600/80" />
          Sync OK
        </span>
        <span className="ml-auto flex items-center gap-1 tabular-nums">
          {sending && <Loader2 className="size-2.5 animate-spin" />}
          {project.name} ·{' '}
          {info?.sessionId
            ? t('会话 {{id}}', { id: info.sessionId.slice(0, 8) })
            : t('新会话')}
        </span>
      </footer>
    </section>
  )
}
