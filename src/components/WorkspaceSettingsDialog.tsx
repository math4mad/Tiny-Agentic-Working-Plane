/**
 * 工作区弹层：查看/切换仓库目录、浏览上下文地图、管理研究报告。
 *
 * 数据来自 `.agentworkingplane/`；浏览器预览没有文件系统，只显示说明。
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Check, FolderOpen, Link2, Plus } from 'lucide-react'
import { BodyDialog } from '@/components/activity/BodyDialog'
import { MarkdownEditor } from '@/components/MarkdownEditor'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Modal } from '@/components/ui/modal'
import {
  changeWorkspaceRoot,
  createResearchReport,
  fetchContextMap,
  fetchResearchBody,
  fetchResearchReports,
  fetchWorkspaceInfo,
} from '@/api/workspace'
import type {
  ContextKind,
  ContextMap,
  ResearchReport,
  WorkspaceInfo,
} from '@/shared/workspaceApi'
import { copyToClipboard } from '@/lib/taskLink'
import { useAppDispatch } from '@/store/hooks'
import { todoActions } from '@/store/todoSlice'

/** 弹层属性。 */
export interface WorkspaceSettingsDialogProps {
  onClose: () => void
}

/** 上下文类型的中文标签。 */
const KIND_LABEL: Record<ContextKind, string> = {
  'task-note': '任务备注',
  memo: '备忘录',
  review: '评论',
  research: '研究报告',
}

/** 复制 URI 的小按钮。 */
function CopyUri({ uri }: { uri: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <button
      type="button"
      aria-label="复制 URI"
      title={uri}
      onClick={() => {
        void copyToClipboard(uri).then((ok) => {
          if (!ok) return
          setCopied(true)
          window.setTimeout(() => setCopied(false), 1200)
        })
      }}
      className="flex size-4.5 shrink-0 items-center justify-center rounded text-muted-foreground/50 transition-colors hover:bg-accent hover:text-foreground"
    >
      {copied ? <Check className="size-2.5 text-emerald-600" /> : <Link2 className="size-2.5" />}
    </button>
  )
}

/** 新建研究报告弹层。 */
function ResearchDialog({
  onClose,
  onCreated,
}: {
  onClose: () => void
  onCreated: () => void
}) {
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const save = (): void => {
    if (title.trim().length === 0 || body.trim().length === 0) {
      setError('请填写标题与正文')
      return
    }
    setSaving(true)
    void createResearchReport({ title, body })
      .then(() => {
        onCreated()
        onClose()
      })
      .catch((cause: unknown) => {
        setError(cause instanceof Error ? cause.message : '保存失败')
      })
      .finally(() => setSaving(false))
  }

  return (
    <Modal
      title="新建研究报告"
      subtitle="保存到 .agentworkingplane/Research/"
      widthClass="max-w-lg"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onClose}>
            取消
          </Button>
          <Button size="sm" onClick={save} disabled={saving}>
            保存
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <Input
          autoFocus
          value={title}
          onChange={(event) => {
            setTitle(event.target.value)
            setError(null)
          }}
          placeholder="报告标题，例如：Jira 调研"
          className="text-[13px]"
        />
        <MarkdownEditor
          value={body}
          onChange={(value) => {
            setBody(value)
            setError(null)
          }}
          minHeightClass="min-h-36"
          ariaLabel="研究报告正文"
        />
        {error !== null && <p className="text-[11px] text-destructive">{error}</p>}
      </div>
    </Modal>
  )
}

/** 工作区与上下文地图。 */
export function WorkspaceSettingsDialog({ onClose }: WorkspaceSettingsDialogProps) {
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
      setError(cause instanceof Error ? cause.message : '读取工作区失败')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void reload()
  }, [reload])

  const switchRoot = (): void => {
    setError(null)
    setNotice(null)
    void changeWorkspaceRoot(rootInput)
      .then((next) => {
        if (next === null) {
          setError('切换工作区仅在桌面端可用')
          return
        }
        setInfo(next)
        setRootInput(next.rootDir)
        setNotice('已切换工作区，任务列表已重新加载')
        dispatch(todoActions.loadRequested())
        void reload()
      })
      .catch((cause: unknown) => {
        setError(cause instanceof Error ? cause.message : '切换失败')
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
    <>
      <Modal
        title="工作区"
        subtitle="数据随 Git 仓库走：.agentworkingplane/"
        widthClass="max-w-3xl"
        onClose={onClose}
        footer={
          <Button size="sm" onClick={onClose}>
            关闭
          </Button>
        }
      >
        <div className="flex max-h-[62vh] flex-col gap-4 overflow-y-auto pr-0.5">
          {loading && <p className="text-[12px] text-muted-foreground">正在读取工作区…</p>}

          {!loading && info === null && (
            <div className="rounded-lg border border-dashed border-border px-3 py-2.5 text-[12px] text-muted-foreground">
              浏览器预览使用 localStorage；工作区目录、上下文地图与研究报告仅在桌面端可用。
            </div>
          )}

          {info !== null && (
            <section className="flex flex-col gap-2">
              <div className="flex items-center gap-1.5 text-[12px] font-medium">
                <FolderOpen className="size-3.5 text-muted-foreground" />
                仓库目录
              </div>
              <p className="truncate font-mono text-[10.5px] text-muted-foreground" title={info.dataDir}>
                {info.dataDir}
              </p>
              <div className="flex items-center gap-2">
                <Input
                  value={rootInput}
                  onChange={(event) => setRootInput(event.target.value)}
                  aria-label="工作区根目录"
                  className="h-7 font-mono text-[11px]"
                />
                <Button size="sm" variant="outline" onClick={switchRoot}>
                  切换
                </Button>
              </div>
              <p className="text-[10.5px] text-muted-foreground/70">
                workspaceId：<span className="font-mono">{info.workspaceId}</span>
              </p>
              {notice !== null && <p className="text-[11px] text-emerald-600">{notice}</p>}
              {error !== null && <p className="text-[11px] text-destructive">{error}</p>}
            </section>
          )}

          {context !== null && (
            <section className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-medium">上下文地图</span>
                <span className="text-[10.5px] text-muted-foreground">
                  {context.entries.length} 条 · 摘要优先
                </span>
              </div>

              <div className="flex flex-wrap gap-1">
                {(['all', 'task-note', 'memo', 'review', 'research'] as const).map((kind) => (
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
                    {kind === 'all' ? '全部' : KIND_LABEL[kind]}
                  </button>
                ))}
              </div>

              {entries.length === 0 ? (
                <p className="text-[11px] text-muted-foreground/70">
                  还没有可披露的上下文；添加任务备注、备忘录或研究报告后会出现在这里。
                </p>
              ) : (
                <ul className="flex flex-col divide-y divide-border/60 rounded-lg border border-border/70">
                  {entries.map((entry) => (
                    <li key={entry.id} className="group flex items-start gap-2 px-2 py-1.5">
                      <Badge
                        variant="outline"
                        className="mt-0.5 h-4 shrink-0 rounded border-border/70 px-1 text-[9.5px] font-normal text-muted-foreground"
                      >
                        {KIND_LABEL[entry.kind]}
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
            </section>
          )}

          {info !== null && (
            <section className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-medium">研究报告</span>
                <button
                  type="button"
                  onClick={() => setResearchOpen(true)}
                  className="flex items-center gap-0.5 rounded-full border border-dashed border-border px-2 py-0.5 text-[10.5px] text-muted-foreground hover:border-primary/50 hover:text-foreground"
                >
                  <Plus className="size-2.5" />
                  新建报告
                </button>
              </div>
              {reports.length === 0 ? (
                <p className="text-[11px] text-muted-foreground/70">
                  还没有报告；Research 文件夹用于沉淀调研结论。
                </p>
              ) : (
                <ul className="flex flex-col">
                  {reports.map((report) => (
                    <li key={report.id} className="flex items-center gap-2 px-1 py-1">
                      <button
                        type="button"
                        className="min-w-0 flex-1 text-left"
                        onClick={() => setReading(report)}
                      >
                        <p className="truncate text-[11.5px]">{report.title}</p>
                        <p className="truncate text-[10.5px] text-muted-foreground">
                          {report.summary}
                        </p>
                      </button>
                      <CopyUri uri={researchUri(report)} />
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </div>
      </Modal>

      {researchOpen && (
        <ResearchDialog
          onClose={() => setResearchOpen(false)}
          onCreated={() => void reload()}
        />
      )}

      {reading !== null && (
        <BodyDialog
          title={reading.title}
          uri={researchUri(reading)}
          load={() => fetchResearchBody(reading.id)}
          onClose={() => setReading(null)}
        />
      )}
    </>
  )
}
