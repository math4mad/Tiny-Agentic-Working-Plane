/**
 * 侧栏底部的 Agent/MCP 连接状态。
 *
 * 数据来自后端 `mcp:status`；浏览器预览没有后端，显示「仅桌面端」。
 */
import { useCallback, useEffect, useState } from 'react'
import { Check, ChevronDown, Copy, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { canReadMcpStatus, fetchMcpStatus } from '@/api/mcp'
import { useT } from '@/i18n'
import type { McpStatus } from '@/shared/taskApi'

/** 时间戳 → 本地时分秒；空值显示占位符。 */
function formatTime(iso: string | null, locale: string): string {
  if (iso === null) return '—'
  return new Date(iso).toLocaleTimeString(locale, { hour12: false })
}

/** 状态圆点的颜色。 */
function dotClass(status: McpStatus | null, failed: boolean): string {
  if (failed) return 'bg-destructive'
  if (!canReadMcpStatus) return 'bg-muted-foreground/40'
  if (status?.running) return 'bg-emerald-500'
  return 'bg-muted-foreground/40'
}

/** 侧栏 Agent 连接面板：折叠时只占一行。 */
export function AgentStatus() {
  const { t, locale } = useT()
  const [status, setStatus] = useState<McpStatus | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(canReadMcpStatus)
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)

  const refresh = useCallback(async () => {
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
    if (!canReadMcpStatus) return
    const timer = window.setInterval(() => void refresh(), 15_000)
    return () => window.clearInterval(timer)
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

  const failure = error ?? status?.error ?? null

  return (
    <section className="border-t border-sidebar-border">
      <button
        type="button"
        onClick={() => {
          setOpen((current) => !current)
          if (!open) void refresh()
        }}
        aria-expanded={open}
        className="flex h-8 w-full items-center gap-2 px-3 text-[12.5px] text-sidebar-foreground/80 transition-colors hover:bg-sidebar-accent"
      >
        <span className={`size-1.5 shrink-0 rounded-full ${dotClass(status, error !== null)}`} />
        <span className="flex-1 text-left">{t('Agent 连接')}</span>
        <span className="text-[10.5px] text-muted-foreground/80">{label}</span>
        <ChevronDown
          className={`size-3.5 text-muted-foreground transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div className="space-y-2 px-3 pb-3 text-[11px] leading-5 text-muted-foreground">
          {!canReadMcpStatus ? (
            <p>{t('浏览器预览不启动 MCP；在 TinyJS 桌面端打开后可查看连接状态。')}</p>
          ) : (
            <>
              <div className="flex items-start justify-between gap-2">
                <span>{t('地址')}</span>
                <span className="max-w-38 truncate font-mono text-[10px] text-foreground">
                  {status?.url ?? '—'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span>{t('工具 / 调用')}</span>
                <span className="tabular-nums text-foreground">
                  {status?.tools.total ?? 0} / {status?.calls ?? 0}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span>{t('最近调用')}</span>
                <span className="text-foreground">
                  {formatTime(status?.lastCallAt ?? null, locale)}
                </span>
              </div>
              {failure !== null && <p className="text-destructive">{failure}</p>}
              <div className="flex items-center gap-1.5 pt-0.5">
                <Button variant="outline" size="xs" className="gap-1" onClick={() => void refresh()}>
                  <RefreshCw className="size-3" />
                  {t('刷新')}
                </Button>
                <Button
                  variant="outline"
                  size="xs"
                  className="gap-1"
                  disabled={status?.config === null || status?.config === undefined}
                  onClick={() => void copyConfig()}
                >
                  {copied ? <Check className="size-3" /> : <Copy className="size-3" />}
                  {copied ? t('已复制') : t('复制配置')}
                </Button>
              </div>
            </>
          )}
        </div>
      )}
    </section>
  )
}
