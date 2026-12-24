/**
 * 项目视图的扩展页签外壳与 Overview / TimeLine。
 *
 * 面板视觉参照 Tiny-Todo：居中 max-w-3xl 卡片、带图标标题行与列表摘要。
 * Stage / Git Tree / Research 各自拆成独立文件，共享这里的布局与排序控件。
 */
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import {
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
  FileText,
  RefreshCw,
  ScrollText,
} from 'lucide-react'
import { MarkdownView } from '@/components/MarkdownView'
import { Button } from '@/components/ui/button'
import { fetchReadme } from '@/api/repo'
import { useT } from '@/i18n'
import type { ReadmeResult } from '@/shared/repoApi'
import { cn } from '@/lib/utils'

/** 时间戳 → `MM-DD HH:mm`。 */
export function stamp(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  const pad = (value: number): string => String(value).padStart(2, '0')
  return `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

/** 页签的通用外壳：居中卡片 + 标题行 + 刷新按钮。 */
export function PanelShell({
  icon,
  title,
  hint,
  onRefresh,
  children,
}: {
  icon: typeof ScrollText
  title: string
  hint: string
  onRefresh?: () => void
  children: ReactNode
}) {
  const { t } = useT()
  const Icon = icon
  return (
    <section className="flex min-h-0 w-full flex-1 flex-col overflow-hidden px-7 pb-5">
      <div className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col">
        <div className="flex h-11 shrink-0 items-center gap-2 px-1">
          <Icon className="size-4 text-primary/80" />
          <h2 className="text-[13px] font-semibold">{title}</h2>
          <span className="truncate text-[11px] text-muted-foreground/80">{hint}</span>
          {onRefresh !== undefined && (
            <Button
              variant="ghost"
              size="icon-sm"
              className="ml-auto text-muted-foreground"
              aria-label={t('刷新')}
              onClick={onRefresh}
            >
              <RefreshCw className="size-3.5" />
            </Button>
          )}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto rounded-2xl border border-border/70 bg-card/85 p-2 shadow-xs">
          {children}
        </div>
      </div>
    </section>
  )
}

/** 空状态 / 提示行。 */
export function Hint({ children }: { children: ReactNode }) {
  return (
    <p className="px-3 py-8 text-center text-[12px] leading-5 text-muted-foreground/75">
      {children}
    </p>
  )
}

/** 面板内的小工具条：搜索 + 排序。 */
export function PanelToolbar({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-1.5 px-1 pt-1 pb-2">{children}</div>
}

/** 排序切换按钮组：时间倒序 / 正序。 */
export function SortToggle({
  descending,
  onChange,
  descendingLabel = '时间倒序',
  ascendingLabel = '时间正序',
}: {
  descending: boolean
  onChange: (descending: boolean) => void
  descendingLabel?: string
  ascendingLabel?: string
}) {
  const { tText } = useT()
  return (
    <div className="ml-auto flex items-center gap-1">
      <button
        type="button"
        onClick={() => onChange(true)}
        className={cn(
          'inline-flex h-7 items-center gap-1 rounded-lg px-2 text-[11px] transition-colors',
          descending
            ? 'bg-primary/10 font-medium text-primary'
            : 'text-muted-foreground hover:bg-accent hover:text-foreground',
        )}
      >
        <ArrowDownWideNarrow className="size-3.5" />
        {tText(descendingLabel)}
      </button>
      <button
        type="button"
        onClick={() => onChange(false)}
        className={cn(
          'inline-flex h-7 items-center gap-1 rounded-lg px-2 text-[11px] transition-colors',
          !descending
            ? 'bg-primary/10 font-medium text-primary'
            : 'text-muted-foreground hover:bg-accent hover:text-foreground',
        )}
      >
        <ArrowUpNarrowWide className="size-3.5" />
        {tText(ascendingLabel)}
      </button>
    </div>
  )
}

/** Overview：渲染工作区根目录的 README。 */
export function ReadmePanel() {
  const { t } = useT()
  const [readme, setReadme] = useState<ReadmeResult | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback((): void => {
    setLoading(true)
    void fetchReadme()
      .then(setReadme)
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    load()
  }, [load])

  return (
    <PanelShell
      icon={FileText}
      title="README"
      hint={readme?.exists === true && readme.name !== null ? readme.name : t('项目说明')}
      onRefresh={load}
    >
      {loading ? (
        <Hint>{t('正在读取 README…')}</Hint>
      ) : readme === null ? (
        <Hint>{t('README 仅桌面端可渲染。')}</Hint>
      ) : !readme.exists ? (
        <Hint>
          {t('工作区根目录下没有 `README.md`。在 `&lt;workspace&gt;/README.md` 写项目说明后会自动出现在这里。')}
        </Hint>
      ) : (
        <article className="px-4 py-3 pb-6">
          <MarkdownView markdown={readme.body} />
        </article>
      )}
    </PanelShell>
  )
}

/** TimeLine：暂留页面。 */
export function TimelinePanel() {
  const { t } = useT()
  return (
    <PanelShell icon={ScrollText} title="TimeLine" hint={t('暂留页面')}>
      <div className="mt-2 flex flex-col items-center gap-2 rounded-xl border border-dashed border-border/70 px-6 py-12 text-center">
        <ScrollText className="size-6 text-muted-foreground/40" />
        <p className="text-[13px] text-foreground/80">{t('TimeLine 暂留')}</p>
        <p className="max-w-90 text-[11.5px] leading-5 text-muted-foreground">
          {t('后续会把 Stage 推进、Git 提交、任务完成与评论合并成一条时间轴；当前先保留入口。')}
        </p>
      </div>
    </PanelShell>
  )
}
