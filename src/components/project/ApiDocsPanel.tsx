/**
 * API 文档页签：通过 App 提供的本地静态服务，在 iframe 中加载 TypeDoc 生成的 docs/api。
 */
import { useState } from 'react'
import { BookOpen, ExternalLink, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useDocsInfo } from '@/hooks/useDocsInfo'
import { useT } from '@/i18n'
import { cn } from '@/lib/utils'

/** 新窗口打开本地文档静态页。 */
function openDocs(url: string): void {
  window.open(url, '_blank', 'noopener,noreferrer')
}

/** API 文档页签内容。 */
export function ApiDocsPanel() {
  const { t } = useT()
  const { info, loading, error, reload } = useDocsInfo()
  const [frameKey, setFrameKey] = useState(0)

  const refresh = (): void => {
    reload()
    setFrameKey((value) => value + 1)
  }

  const url = info?.available === true ? info.url : null

  return (
    <section className="flex min-h-0 flex-1 flex-col overflow-hidden px-7 pb-5">
      <div className="flex min-h-0 w-full flex-1 flex-col">
        <div className="flex h-11 shrink-0 items-center gap-2 px-1">
          <BookOpen className="size-4 shrink-0 text-primary/80" />
          <h2 className="shrink-0 text-[13px] font-semibold">{t('API 文档')}</h2>
          <span className="min-w-0 flex-1 truncate text-[11px] text-muted-foreground/80">
            {url !== null
              ? t('TypeDoc 静态页面 · {{url}}', { url })
              : t('TypeDoc 生成的接口文档')}
          </span>
          {url !== null && (
            <Button
              variant="outline"
              size="xs"
              className="gap-1"
              onClick={() => openDocs(url)}
            >
              <ExternalLink className="size-3" />
              {t('在新窗口打开')}
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon-sm"
            className="text-muted-foreground"
            aria-label={t('刷新 API 文档')}
            disabled={loading}
            onClick={refresh}
          >
            <RefreshCw className={cn('size-3.5', loading && 'animate-spin')} />
          </Button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-border/70 bg-card/85 shadow-xs">
          {loading && info === null ? (
            <div className="flex min-h-0 flex-1 items-center justify-center px-6 py-10 text-center">
              <p className="text-[12px] text-muted-foreground">
                {t('正在连接 API 文档服务…')}
              </p>
            </div>
          ) : error !== null ? (
            <div className="flex min-h-0 flex-1 items-center justify-center px-6 py-10 text-center">
              <p className="text-[12px] text-destructive">
                {t('读取 API 文档失败：{{error}}', { error })}
              </p>
            </div>
          ) : info === null ? (
            <div className="flex min-h-0 flex-1 items-center justify-center px-8 py-10 text-center">
              <p className="max-w-md text-[12px] leading-5 text-muted-foreground">
                {t('API 文档仅在 TinyJS 桌面端可用；浏览器预览不连接后端静态服务。')}
              </p>
            </div>
          ) : url === null ? (
            <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 px-8 py-10 text-center">
              <div className="flex size-12 items-center justify-center rounded-2xl bg-muted/70 text-muted-foreground">
                <BookOpen className="size-5" />
              </div>
              <p className="text-[14px] font-semibold">{t('尚未找到 API 文档')}</p>
              <p className="max-w-md text-[12px] leading-5 text-muted-foreground">
                {info.error ??
                  t('需要先生成 TypeDoc 静态页面，并确认目录中存在 index.html。')}
              </p>
              <code className="mt-0.5 truncate rounded-md border border-border/70 bg-muted/60 px-2 py-1 font-mono text-[11px] text-foreground">
                {info.dir}
              </code>
              <code className="rounded-lg bg-primary/10 px-2.5 py-1 font-mono text-[11.5px] text-primary">
                pnpm run docs
              </code>
              <p className="max-w-md text-[11px] leading-5 text-muted-foreground/80">
                {t('生成后刷新本页即可加载，或到 设置 → API 文档 查看入口。')}
              </p>
            </div>
          ) : (
            <iframe
              key={`${url}-${frameKey}`}
              src={url}
              title={t('API 文档')}
              className="min-h-0 w-full flex-1 border-0 bg-background"
            />
          )}
        </div>
      </div>
    </section>
  )
}
