/**
 * Research 页签：读取 `.agentworkingplane/Research` 的报告，支持搜索、排序与正文弹窗。
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { FileText, Search } from 'lucide-react'
import { BodyDialog } from '@/components/activity/BodyDialog'
import { fetchResearchBody, fetchResearchReports } from '@/api/workspace'
import { useT } from '@/i18n'
import type { ResearchReport } from '@/shared/workspaceApi'
import { Hint, PanelShell, PanelToolbar, SortToggle, stamp } from './ProjectPanels'

/** Research：读取 `.agentworkingplane/Research` 的报告。 */
export function ResearchPanel() {
  const { t } = useT()
  const [reports, setReports] = useState<ResearchReport[]>([])
  const [loading, setLoading] = useState(true)
  const [reading, setReading] = useState<ResearchReport | null>(null)
  const [query, setQuery] = useState('')
  const [descending, setDescending] = useState(true)

  const load = useCallback((): void => {
    setLoading(true)
    void fetchResearchReports()
      .then(setReports)
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const filtered = useMemo(() => {
    const keyword = query.trim().toLowerCase()
    const result =
      keyword.length === 0
        ? [...reports]
        : reports.filter(
            (report) =>
              report.title.toLowerCase().includes(keyword) ||
              report.summary.toLowerCase().includes(keyword) ||
              report.file.toLowerCase().includes(keyword),
          )
    result.sort((a, b) => (descending ? -1 : 1) * a.createdAt.localeCompare(b.createdAt))
    return result
  }, [descending, query, reports])

  return (
    <PanelShell
      icon={FileText}
      title="Research"
      hint={t('调研文档 · {{count}}', {
        count:
          filtered.length === reports.length
            ? reports.length
            : `${filtered.length}/${reports.length}`,
      })}
      onRefresh={load}
    >
      {loading ? (
        <Hint>{t('正在读取研究报告…')}</Hint>
      ) : reports.length === 0 ? (
        <Hint>
          {t('还没有研究报告。在侧栏「工作区」弹层里新建报告，会保存到 `.agentworkingplane/Research/`。')}
        </Hint>
      ) : (
        <>
          <PanelToolbar>
            <div className="relative min-w-40 flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground/70" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t('搜索报告标题、摘要或文件名')}
                aria-label={t('搜索研究报告')}
                className="h-8 w-full rounded-lg border border-border/70 bg-background/50 pr-2.5 pl-8 text-[12px] text-foreground placeholder:text-muted-foreground/60 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none"
              />
            </div>
            <SortToggle
              descending={descending}
              onChange={setDescending}
              descendingLabel={t('最新')}
              ascendingLabel={t('最早')}
            />
          </PanelToolbar>

          {filtered.length === 0 ? (
            <Hint>{t('没有匹配「{{query}}」的研究报告。', { query: query.trim() })}</Hint>
          ) : (
            <ul className="flex flex-col divide-y divide-border/60">
              {filtered.map((report) => (
                <li key={report.id}>
                  <button
                    type="button"
                    onClick={() => setReading(report)}
                    className="group flex w-full items-start gap-3 rounded-lg px-2 py-2.5 text-left transition-colors hover:bg-accent/55"
                  >
                    <FileText className="mt-0.5 size-3.5 shrink-0 text-muted-foreground/60" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-medium">{report.title}</p>
                      <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-5 text-muted-foreground">
                        {report.summary}
                      </p>
                    </div>
                    <div className="mt-0.5 flex shrink-0 flex-col items-end gap-0.5">
                      <span className="max-w-44 truncate font-mono text-[9.5px] text-muted-foreground/60">
                        {report.file}
                      </span>
                      <span className="text-[9.5px] tabular-nums text-muted-foreground/50">
                        {stamp(report.createdAt)}
                      </span>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {reading !== null && (
        <BodyDialog
          title={reading.title}
          uri={reading.file}
          load={() => fetchResearchBody(reading.id)}
          onClose={() => setReading(null)}
        />
      )}
    </PanelShell>
  )
}
