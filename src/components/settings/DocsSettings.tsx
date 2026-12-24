/**
 * API 文档设置分区：展示 App 本地静态服务状态、文档目录，并提供静态网页入口。
 */
import { useState } from 'react'
import { Check, Copy, ExternalLink, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useDocsInfo } from '@/hooks/useDocsInfo'
import { useT } from '@/i18n'
import { cn } from '@/lib/utils'
import { SettingsSection } from './SettingsShared'

/** 一行只读信息：左侧标签，右侧值。 */
function InfoRow({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <span className="shrink-0 text-muted-foreground">{label}</span>
      <span
        className={cn(
          'min-w-0 break-all text-right text-[11px] text-foreground',
          mono && 'font-mono text-[10.5px]',
        )}
        title={value}
      >
        {value}
      </span>
    </div>
  )
}

/** API 文档设置分区。 */
export function DocsSettings() {
  const { t, locale } = useT()
  const { info, loading, error, reload } = useDocsInfo()
  const [copied, setCopied] = useState(false)

  const url = info?.available === true ? info.url : null
  const updatedAt =
    info?.updatedAt !== null && info?.updatedAt !== undefined
      ? new Date(info.updatedAt).toLocaleString(locale)
      : null

  const open = (): void => {
    if (url === null) return
    window.open(url, '_blank', 'noopener,noreferrer')
  }

  const copy = async (): Promise<void> => {
    if (url === null) return
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    } catch {
      // 剪贴板不可用时保持静默，用户仍可手动选择地址。
    }
  }

  return (
    <div className="space-y-6">
      <SettingsSection
        title={t('API 文档')}
        hint={t('TypeDoc 生成的静态接口文档，由 App 内置本地服务加载。')}
        scope="host"
        action={
          info !== null || error !== null ? (
            <Button
              variant="outline"
              size="xs"
              className="gap-1"
              disabled={loading}
              onClick={reload}
            >
              <RefreshCw className={cn('size-3', loading && 'animate-spin')} />
              {t('刷新')}
            </Button>
          ) : undefined
        }
      >
        {error !== null ? (
          <div className="rounded-xl border border-dashed border-destructive/40 px-3 py-2.5 text-[12px] leading-relaxed text-destructive">
            {t('读取 API 文档服务失败：{{error}}', { error })}
          </div>
        ) : info === null && loading ? (
          <p className="text-[12px] text-muted-foreground">{t('读取中…')}</p>
        ) : info === null ? (
          <div className="rounded-xl border border-dashed border-border px-3 py-2.5 text-[12px] leading-relaxed text-muted-foreground">
            {t(
              '浏览器预览不启动本地文档服务；在 TinyJS 桌面端打开后，可在此进入 API 文档，并在 Project → API 文档页签内查看。',
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-3 rounded-xl border border-border/80 bg-card p-3">
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  'size-2 shrink-0 rounded-full',
                  url !== null
                    ? 'bg-emerald-500'
                    : info.serving
                      ? 'bg-amber-500'
                      : 'bg-muted-foreground/40',
                )}
              />
              <span className="text-[12.5px] font-medium">{t('文档入口')}</span>
              <span className="ml-auto text-[11px] text-muted-foreground">
                {url !== null ? t('运行中') : info.serving ? t('未找到文档') : t('未启动')}
              </span>
            </div>

            {url !== null ? (
              <>
                <div className="flex flex-col gap-1.5 text-[11.5px]">
                  <InfoRow label={t('地址')} value={url} mono />
                  <InfoRow label={t('文档目录')} value={info.dir} mono />
                  {updatedAt !== null && (
                    <InfoRow label={t('生成时间')} value={updatedAt} />
                  )}
                </div>
                <p className="text-[11px] leading-relaxed text-muted-foreground">
                  {t(
                    '点击入口会在新窗口打开静态网页；Project 视图的「API 文档」页签内也会内嵌同一页面。',
                  )}
                </p>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Button size="xs" className="gap-1" onClick={open}>
                    <ExternalLink className="size-3" />
                    {t('打开 API 文档')}
                  </Button>
                  <Button
                    variant="outline"
                    size="xs"
                    className="gap-1"
                    onClick={() => void copy()}
                  >
                    {copied ? <Check className="size-3" /> : <Copy className="size-3" />}
                    {copied ? t('已复制') : t('复制地址')}
                  </Button>
                </div>
              </>
            ) : (
              <>
                {info.error !== null && (
                  <p className="text-[11px] text-destructive">{info.error}</p>
                )}
                <p className="text-[11.5px] leading-relaxed text-muted-foreground">
                  {t(
                    '还没有生成静态文档。请在项目根目录运行下面的命令生成 docs/api，然后点击刷新。',
                  )}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <code className="rounded-md bg-muted/70 px-2 py-1 font-mono text-[11px]">
                    pnpm run docs
                  </code>
                  <span
                    className="min-w-0 flex-1 truncate font-mono text-[10px] text-muted-foreground/70"
                    title={info.dir}
                  >
                    {info.dir}
                  </span>
                </div>
              </>
            )}
          </div>
        )}
      </SettingsSection>
    </div>
  )
}
