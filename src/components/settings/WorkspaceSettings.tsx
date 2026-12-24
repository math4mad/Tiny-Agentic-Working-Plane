/**
 * 工作区设置：查看 / 切换仓库目录、浏览上下文地图、管理研究报告。
 *
 * 数据来自 `.agentworkingplane/`；浏览器预览没有文件系统，只显示说明。
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { FolderOpen, Plus } from 'lucide-react'
import { BodyDialog } from '@/components/activity/BodyDialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  changeWorkspaceRoot,
  fetchContextMap,
  fetchResearchBody,
  fetchResearchReports,
  fetchWorkspaceInfo,
} from '@/api/workspace'
import type { ContextKind, ContextMap, ResearchReport, WorkspaceInfo } from '@/shared/workspaceApi'
import { useT } from '@/i18n'
import { useAppDispatch } from '@/store/hooks'
import { todoActions } from '@/store/todoSlice'
import { SettingsSection } from './SettingsShared'
import { CopyUri, ResearchDialog } from './WorkspaceParts'

/** 上下文类型的中文标签。 */
const KIND_LABEL: Record<ContextKind, string> = {
  'task-note': '任务备注',
  memo: '备忘录',
  review: '评论',
  research: '研究报告',
}

/** 上下文筛选项。 */
const KIND_FILTERS: ReadonlyArray<ContextKind | 'all'> = [
  'all',
  'task-note',
  'memo',
  'review',
  'research',
]

/** 工作区分区。 */
export function WorkspaceSettings() {
  const { t, tText } = useT()
  const dispatch = useAppDispatch()
  const [info, setInfo] = useState<WorkspaceInfo | null>(null)
  const [context, setContext] = useState<ContextMap | null>(null)
  const [reports, setReports] = useState<ResearchReport[]>([])
  const [rootInput, setRootInput] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [researchOpen, setResearchOpen] = useState(false)
  const [reading, setReading] = useState<ResearchReport | null>(null)
  const [filter, setFilter] = useState<ContextKind | 'all'>('all')

  /** 拉取工作区信息、上下文地图与报告列表。 */
  const reload = useCallback(async (): Promise<void> => {
    setLoading(true)
    try {
      const [nextInfo, nextContext, nextReports] = await Promise.all([
        fetchWorkspaceInfo(),
        fetchContextMap(),
        fetchResearchReports(),
      ])
      setInfo(nextInfo)
      setContext(nextContext)
      setReports(nextReports)
      if (nextInfo !== null) setRootInput(nextInfo.rootDir)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t('读取工作区失败'))
    } finally {
      setLoading(false)
    }
  }, [t])

  useEffect(() => {
    void reload()
  }, [reload])

  const switchRoot = (): void => {
    setError(null)
    setNotice(null)
    void changeWorkspaceRoot(rootInput)
      .then((next) => {
        if (next === null) {
          setError(t('切换工作区仅在桌面端可用'))
          return
        }
        setInfo(next)
        setRootInput(next.rootDir)
        setNotice(t('已切换工作区，任务列表已重新加载'))
        dispatch(todoActions.loadRequested())
        void reload()
      })
      .catch((cause: unknown) => {
        setError(cause instanceof Error ? cause.message : t('切换失败'))
      })
  }

  const entries = useMemo(() => {
    if (context === null) return []
    return filter === 'all'
      ? context.entries
      : context.entries.filter((entry) => entry.kind === filter)
  }, [context, filter])

  const researchUri = (report: ResearchReport): string =>
    info === null
      ? `Research/${report.file}`
      : `workingplane://workspace/${encodeURIComponent(info.workspaceId)}/research/${encodeURIComponent(report.id)}`

  return (
    <div className="space-y-6">
      {loading && <p className="text-[12px] text-muted-foreground">{t('正在读取工作区…')}</p>}

      {!loading && info === null && (
        <div className="rounded-xl border border-dashed border-border px-3 py-2.5 text-[12px] leading-relaxed text-muted-foreground">
          {t('浏览器预览使用 localStorage；工作区目录、上下文地图与研究报告仅在桌面端可用。')}
        </div>
      )}

      {info !== null && (
        <SettingsSection
          title={t('仓库目录')}
          hint={t('数据随 Git 仓库走：任务、备忘录与报告保存在仓库内的 .agentworkingplane/。')}
          scope="workspace"
        >
          <div className="flex flex-col gap-2 rounded-xl border border-border/80 bg-card p-3">
            <div className="flex items-center gap-1.5 text-[12px] font-medium">
              <FolderOpen className="size-3.5 text-muted-foreground" />
              {t('当前数据目录')}
            </div>
            <p
              className="truncate font-mono text-[10.5px] text-muted-foreground"
              title={info.dataDir}
            >
              {info.dataDir}
            </p>
            <div className="flex items-center gap-2">
              <Input
                value={rootInput}
                onChange={(event) => setRootInput(event.target.value)}
                aria-label={t('工作区根目录')}
                className="h-7 font-mono text-[11px]"
              />
              <Button size="sm" variant="outline" onClick={switchRoot}>
                {t('切换')}
              </Button>
            </div>
            <p className="text-[10.5px] text-muted-foreground/70">
              workspaceId：<span className="font-mono">{info.workspaceId}</span>
            </p>
            {notice !== null && <p className="text-[11px] text-emerald-600">{notice}</p>}
            {error !== null && <p className="text-[11px] text-destructive">{error}</p>}
          </div>
        </SettingsSection>
      )}

      {context !== null && (
        <SettingsSection
          title={t('上下文地图')}
          hint={t('供 Agent 与人类检索的可披露上下文，摘要优先。')}
          scope="workspace"
          action={
            <span className="text-[10.5px] text-muted-foreground tabular-nums">
              {t('{{n}} 条', { n: context.entries.length })}
            </span>
          }
        >
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap gap-1">
              {KIND_FILTERS.map((kind) => (
                <button
                  key={kind}
                  type="button"
                  onClick={() => setFilter(kind)}
                  className={
                    filter === kind
                      ? 'rounded-full bg-secondary px-2 py-0.5 text-[10.5px] font-medium text-secondary-foreground'
                      : 'rounded-full border border-border/70 px-2 py-0.5 text-[10.5px] text-muted-foreground hover:bg-accent'
                  }
                >
                  {kind === 'all' ? t('全部') : tText(KIND_LABEL[kind])}
                </button>
              ))}
            </div>

            {entries.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border px-3 py-2.5 text-[11px] text-muted-foreground/80">
                {t('还没有可披露的上下文；添加任务备注、备忘录或研究报告后会出现在这里。')}
              </p>
            ) : (
              <ul className="flex flex-col divide-y divide-border/60 rounded-xl border border-border/70 bg-card">
                {entries.map((entry) => (
                  <li key={entry.id} className="group flex items-start gap-2 px-2.5 py-2">
                    <Badge
                      variant="outline"
                      className="mt-0.5 h-4 shrink-0 rounded border-border/70 px-1 text-[9.5px] font-normal text-muted-foreground"
                    >
                      {tText(KIND_LABEL[entry.kind])}
                    </Badge>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[11.5px]">{entry.title}</p>
                      <p className="truncate text-[10.5px] text-muted-foreground">
                        {entry.summary}
                      </p>
                    </div>
                    <span className="mt-0.5 shrink-0 font-mono text-[9.5px] text-muted-foreground/60">
                      {entry.path ?? '—'}
                    </span>
                    <CopyUri uri={entry.uri} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </SettingsSection>
      )}

      {info !== null && (
        <SettingsSection
          title={t('研究报告')}
          hint={t('Research 文件夹用于沉淀调研结论，可在此新建或阅读。')}
          scope="workspace"
          action={
            <button
              type="button"
              onClick={() => setResearchOpen(true)}
              className="flex items-center gap-0.5 rounded-full border border-dashed border-border px-2 py-0.5 text-[10.5px] text-muted-foreground hover:border-primary/50 hover:text-foreground"
            >
              <Plus className="size-2.5" />
              {t('新建报告')}
            </button>
          }
        >
          {reports.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border px-3 py-2.5 text-[11px] text-muted-foreground/80">
              {t('还没有报告；点击「新建报告」开始记录调研结论。')}
            </p>
          ) : (
            <ul className="flex flex-col divide-y divide-border/60 rounded-xl border border-border/70 bg-card">
              {reports.map((report) => (
                <li key={report.id} className="flex items-center gap-2 px-2.5 py-1.5">
                  <button
                    type="button"
                    className="min-w-0 flex-1 text-left"
                    onClick={() => setReading(report)}
                  >
                    <p className="truncate text-[11.5px] font-medium">{report.title}</p>
                    <p className="truncate text-[10.5px] text-muted-foreground">
                      {report.summary}
                    </p>
                  </button>
                  <CopyUri uri={researchUri(report)} />
                </li>
              ))}
            </ul>
          )}
        </SettingsSection>
      )}

      {researchOpen && (
        <ResearchDialog onClose={() => setResearchOpen(false)} onCreated={() => void reload()} />
      )}

      {reading !== null && (
        <BodyDialog
          title={reading.title}
          uri={researchUri(reading)}
          load={() => fetchResearchBody(reading.id)}
          onClose={() => setReading(null)}
        />
      )}
    </div>
  )
}
