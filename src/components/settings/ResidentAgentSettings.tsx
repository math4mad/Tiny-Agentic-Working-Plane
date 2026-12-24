/**
 * 设置面板的「常驻 Agent」分区：展示 pi CLI 状态、内部 MCP 注入、权限档位、
 * 模型覆盖与会话指针，并提供停止 / 重置 / 打开对话面板等操作。
 */
import { useEffect, useState } from 'react'
import { Bot, Loader2, RefreshCw, RotateCcw, Square } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { canUseResidentAgent } from '@/api/agent'
import {
  AGENT_POLICIES,
  AGENT_POLICY_META,
  type AgentPolicy,
} from '@/shared/agent'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { agentActions } from '@/store/agentSlice'
import { Segmented, SettingsSection } from './SettingsShared'

/** 状态行：左侧标签、右侧值。 */
function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <span className="shrink-0 text-muted-foreground">{label}</span>
      <span className="min-w-0 break-all text-right font-mono text-[10.5px] text-foreground">
        {value}
      </span>
    </div>
  )
}

/** 常驻 Agent 设置分区。 */
export function ResidentAgentSettings() {
  const dispatch = useAppDispatch()
  const info = useAppSelector((state) => state.agent.info)
  const infoLoading = useAppSelector((state) => state.agent.infoLoading)
  const infoError = useAppSelector((state) => state.agent.infoError)
  const sending = useAppSelector((state) => state.agent.sending)
  const notice = useAppSelector((state) => state.agent.notice)
  const messageCount = useAppSelector((state) => state.agent.messages.length)

  const [modelDraft, setModelDraft] = useState('')

  useEffect(() => {
    dispatch(agentActions.infoRequested({}))
  }, [dispatch])

  useEffect(() => {
    setModelDraft(info?.model ?? '')
  }, [info?.model])

  if (!canUseResidentAgent) {
    return (
      <div className="rounded-xl border border-dashed border-border px-3 py-2.5 text-[12px] leading-relaxed text-muted-foreground">
        常驻 Agent 依赖 TinyJS 桌面端的 pi 子进程；浏览器预览只能查看说明，无法启动对话。
      </div>
    )
  }

  const policy: AgentPolicy = info?.policy ?? 'confirm'
  const modelDirty = (info?.model ?? '') !== (modelDraft.trim() || '')

  const cliState =
    info === null
      ? infoLoading
        ? '读取中…'
        : '未知'
      : info.installed
        ? `已安装${info.version ? ` ${info.version}` : ''}`
        : '未安装'

  const loginState =
    info === null
      ? '未知'
      : info.loggedIn === false
        ? '未检测到凭证'
        : '已检测到凭证'

  const runtimeState =
    info === null
      ? '未知'
      : sending || info.active
        ? '运行中 · 正在回答'
        : info.running
          ? '运行中 · 待命'
          : '未启动'

  const saveModel = (): void => {
    const cleaned = modelDraft.trim()
    dispatch(agentActions.setPrefsRequested({ model: cleaned.length > 0 ? cleaned : null }))
  }

  return (
    <div className="space-y-6">
      <SettingsSection
        title="pi 运行状态"
        hint="常驻 Agent 使用本机 pi CLI 的 RPC 模式；子进程与会话文件都放在应用数据目录内。"
        scope="device"
        action={
          <Button
            variant="outline"
            size="xs"
            className="gap-1"
            disabled={infoLoading}
            onClick={() => dispatch(agentActions.infoRequested({}))}
          >
            <RefreshCw className={`size-3 ${infoLoading ? 'animate-spin' : ''}`} />
            刷新
          </Button>
        }
      >
        <div className="flex flex-col gap-1.5 rounded-xl border border-border/80 bg-card p-3 text-[11.5px]">
          <InfoRow label="CLI" value={cliState} />
          <InfoRow label="可执行文件" value={info?.binary ?? '—'} />
          <InfoRow label="登录凭证" value={loginState} />
          <InfoRow label="运行时" value={runtimeState} />
          <InfoRow label="内部 MCP" value={info?.mcp ? '已注入 working-plane' : '未注入'} />
          <InfoRow label="会话 id" value={info?.sessionId ?? '（尚无历史会话）'} />
          <InfoRow label="工作目录" value={info?.cwd || '—'} />
          <InfoRow label="最近对话" value={info?.lastAt ?? '—'} />
          {(infoError !== null || (info?.error ?? null) !== null) && (
            <p className="text-[11px] text-destructive">{infoError ?? info?.error}</p>
          )}
          {notice !== null && <p className="text-[11px] text-destructive">{notice}</p>}
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <Button
              variant="outline"
              size="xs"
              className="gap-1"
              onClick={() => dispatch(agentActions.panelOpened())}
            >
              <Bot className="size-3" />
              打开对话面板
            </Button>
            {sending && (
              <Button
                variant="outline"
                size="xs"
                className="gap-1"
                onClick={() => dispatch(agentActions.stopRequested())}
              >
                <Square className="size-3" />
                停止当前运行
              </Button>
            )}
            <Button
              variant="outline"
              size="xs"
              className="gap-1"
              disabled={sending || (messageCount === 0 && info?.sessionId === null)}
              onClick={() => dispatch(agentActions.resetRequested())}
            >
              <RotateCcw className="size-3" />
              重置会话
            </Button>
          </div>
        </div>
      </SettingsSection>

      <SettingsSection
        title="权限档位"
        hint="决定 pi 可以使用哪些工具；确认档位会通过内置扩展在写操作前询问。"
        scope="device"
      >
        <div className="space-y-2">
          <Segmented
            ariaLabel="常驻 Agent 权限档位"
            value={policy}
            options={AGENT_POLICIES.map((item) => ({
              value: item,
              label: AGENT_POLICY_META[item].label,
            }))}
            onChange={(next) => dispatch(agentActions.setPrefsRequested({ policy: next }))}
          />
          <p className="text-[11px] leading-relaxed text-muted-foreground">
            {AGENT_POLICY_META[policy].hint}
          </p>
          {sending && (
            <p className="text-[10.5px] text-muted-foreground/80">
              当前回答结束后，新档位会在下一次运行时生效。
            </p>
          )}
        </div>
      </SettingsSection>

      <SettingsSection
        title="模型覆盖"
        hint="留空时沿用 pi 自身的默认模型；填写后以 --model 传给 pi，例如 anthropic/claude-sonnet-4-5。"
        scope="device"
      >
        <div className="flex items-center gap-1.5">
          <input
            value={modelDraft}
            onChange={(event) => setModelDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && modelDirty) {
                event.preventDefault()
                saveModel()
              }
            }}
            placeholder="留空使用 pi 默认模型"
            aria-label="常驻 Agent 模型"
            className="h-8 min-w-0 flex-1 rounded-lg border border-border/80 bg-background/60 px-2.5 font-mono text-[11.5px] outline-none placeholder:text-muted-foreground/55 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30"
          />
          <Button
            variant="outline"
            size="sm"
            disabled={!modelDirty || sending}
            onClick={saveModel}
          >
            保存
          </Button>
        </div>
        {info?.model && (
          <p className="text-[10.5px] text-muted-foreground/80">当前生效：{info.model}</p>
        )}
        {sending && (
          <p className="flex items-center gap-1 text-[10.5px] text-muted-foreground/80">
            <Loader2 className="size-2.5 animate-spin" />
            回答结束后再修改模型
          </p>
        )}
      </SettingsSection>
    </div>
  )
}
