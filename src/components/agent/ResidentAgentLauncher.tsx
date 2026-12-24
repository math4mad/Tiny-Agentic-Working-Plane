/**
 * 侧栏底部的「常驻 Agent」入口：显示运行状态点并切换对话面板。
 */
import { Bot } from 'lucide-react'
import { canUseResidentAgent } from '@/api/agent'
import { useT } from '@/i18n'
import { cn } from '@/lib/utils'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { agentActions } from '@/store/agentSlice'

/** 侧栏常驻 Agent 按钮。 */
export function ResidentAgentLauncher() {
  const { t } = useT()
  const dispatch = useAppDispatch()
  const panelOpen = useAppSelector((state) => state.agent.panelOpen)
  const sending = useAppSelector((state) => state.agent.sending)
  const installed = useAppSelector((state) => state.agent.info?.installed ?? null)

  const dotClass = sending
    ? 'bg-amber-500 animate-pulse'
    : !canUseResidentAgent
      ? 'bg-muted-foreground/35'
      : installed === false
        ? 'bg-destructive/70'
        : installed
          ? 'bg-emerald-500'
          : 'bg-muted-foreground/40'

  return (
    <button
      type="button"
      onClick={() => dispatch(agentActions.panelToggled())}
      aria-pressed={panelOpen}
      className={cn(
        'flex h-8 items-center gap-2 rounded-[7px] px-1.5 text-[12px] text-sidebar-foreground/75 transition-colors hover:bg-sidebar-accent/70 hover:text-sidebar-accent-foreground',
        panelOpen && 'bg-sidebar-accent font-medium text-sidebar-accent-foreground',
      )}
    >
      <Bot className="size-3.5" strokeWidth={2.2} />
      {t('常驻 Agent')}
      <span className={cn('ml-auto size-1.5 rounded-full', dotClass)} />
      <span className="text-[10px] text-muted-foreground/60">⌘J</span>
    </button>
  )
}
