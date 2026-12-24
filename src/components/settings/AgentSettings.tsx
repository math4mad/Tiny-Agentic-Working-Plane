/**
 * Agent 连接设置：展示 MCP 运行状态、调用统计与客户端配置。
 *
 * 数据来自后端 `mcp:status`；浏览器预览没有后端，只显示说明。
 */
import { useCallback, useEffect, useState } from 'react'
import { Check, Copy, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { canReadMcpStatus, fetchMcpStatus } from '@/api/mcp'
import { useT } from '@/i18n'
import type { McpStatus } from '@/shared/taskApi'
import { SettingsSection } from './SettingsShared'

/** 时间戳 → 本地时分秒；空值显示占位符。 */
function formatTime(iso: string | null, locale: string): string {
  if (iso === null) return '—'
  return new Date(iso).toLocaleTimeString(locale, { hour12: false })
}

/** Agent 连接分区。 */
export function AgentSettings() {
  const { t, locale } = useT()
  const [status, setStatus] = useState<McpStatus | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(canReadMcpStatus)
  const [copied, setCopied] = useState(false)

  const refresh = useCallback(async (): Promise<void> => {
    if (!canReadMcpStatus) {
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      setStatus(await fetchMcpStatus())
      setError(null)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t('读取 MCP 状态失败'))
    } finally {
      setLoading(false)
    }
  }, [t])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const copyConfig = async (): Promise<void> => {
    if (status?.config === null || status?.config === undefined) return
    try {
      await navigator.clipboard.writeText(JSON.stringify(status.config, null, 2))
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    } catch {
      setError(t('复制失败，请手动复制'))
    }
  }

  const label = !canReadMcpStatus
    ? t('仅桌面端')
    : loading && status === null
      ? t('读取中')
      : error !== null
        ? t('异常')
        : status?.running
          ? t('运行中')
          : t('未启动')

  const ok = canReadMcpStatus && error === null && status?.running === true
  const failure = error ?? status?.error ?? null

  return (
    <div className="space-y-6">
      <SettingsSection
        title={t('MCP 服务')}
        hint={t('TinyJS 桌面端启动的本地 MCP 服务，供外部 Agent 读取与写回任务上下文。')}
        scope="host"
        action={
          canReadMcpStatus ? (
            <Button
              variant="outline"
              size="xs"
              className="gap-1"
              onClick={() => void refresh()}
            >
              <RefreshCw className="size-3" />
              {t('刷新')}
            </Button>
          ) : undefined
        }
      >
        {!canReadMcpStatus ? (
          <div className="rounded-xl border border-dashed border-border px-3 py-2.5 text-[12px] leading-relaxed text-muted-foreground">
            {t('浏览器预览不启动 MCP；在 TinyJS 桌面端打开后可查看连接状态、调用统计并复制客户端配置。')}
          </div>
        ) : (
          <div className="flex flex-col gap-3 rounded-xl border border-border/80 bg-card p-3">
            <div className="flex items-center gap-2">
              <span
                className={`size-2 shrink-0 rounded-full ${
                  error !== null
                    ? 'bg-destructive'
                    : ok
                      ? 'bg-emerald-500'
                      : 'bg-muted-foreground/40'
                }`}
              />
              <span className="text-[12.5px] font-medium">{t('Agent 连接')}</span>
              <span className="ml-auto text-[11px] text-muted-foreground">{label}</span>
            </div>

            <div className="flex flex-col gap-1.5 text-[11.5px]">
              <div className="flex items-start justify-between gap-2">
                <span className="text-muted-foreground">{t('地址')}</span>
                <span className="max-w-72 truncate font-mono text-[10.5px] text-foreground">
                  {status?.url ?? '—'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">{t('工具 / 调用')}</span>
                <span className="text-foreground tabular-nums">
                  {status?.tools.total ?? 0} / {status?.calls ?? 0}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">{t('最近调用')}</span>
                <span className="text-foreground">
                  {formatTime(status?.lastCallAt ?? null, locale)}
                </span>
              </div>
            </div>

            {failure !== null && <p className="text-[11px] text-destructive">{failure}</p>}

            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="xs"
                className="gap-1"
                disabled={status?.config === null || status?.config === undefined}
                onClick={() => void copyConfig()}
              >
                {copied ? <Check className="size-3" /> : <Copy className="size-3" />}
                {copied ? t('已复制') : t('复制客户端配置')}
              </Button>
              {status?.config === null && (
                <span className="text-[10.5px] text-muted-foreground/70">
                  {t('服务启动后可复制配置')}
                </span>
              )}
            </div>
          </div>
        )}
      </SettingsSection>
    </div>
  )
}
