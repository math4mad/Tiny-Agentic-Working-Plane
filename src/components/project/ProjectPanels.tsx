/**
 * 项目视图的扩展页签：TimeLine / Stage / Git Tree / Research。
 *
 * 数据全部只读：Stage 与 Git 来自工作区仓库，Research 来自 `.agentworkingplane/`。
 */
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { FileText, GitBranch, GitCommitHorizontal, RefreshCw, ScrollText } from 'lucide-react'
import { BodyDialog } from '@/components/activity/BodyDialog'
import { MarkdownView } from '@/components/MarkdownView'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  fetchResearchBody,
  fetchResearchReports,
} from '@/api/workspace'
import { fetchGitTree, fetchReadme, fetchStageBody, fetchStages } from '@/api/repo'
import type { ResearchReport } from '@/shared/workspaceApi'
import type { GitTree, ReadmeResult, StageFile } from '@/shared/repoApi'
import { cn } from '@/lib/utils'

/** 时间戳 → `MM-DD HH:mm`。 */
function stamp(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  const pad = (value: number): string => String(value).padStart(2, '0')
  return `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

/** 页签的通用外壳：标题 + 刷新按钮 + 内容。 */
function PanelShell({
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
  const Icon = icon
  return (
    <section className="flex min-h-0 w-full flex-1 flex-col overflow-hidden px-7 pb-4">
      <div className="flex items-center gap-2 pb-1">
        <Icon className="size-4 text-muted-foreground" />
        <h2 className="text-[14px] font-semibold">{title}</h2>
        <span className="text-[11px] text-muted-foreground/70">{hint}</span>
        {onRefresh !== undefined && (
          <Button
            variant="ghost"
            size="icon-sm"
            className="ml-auto text-muted-foreground"
            aria-label="刷新"
            onClick={onRefresh}
          >
            <RefreshCw className="size-3.5" />
          </Button>
        )}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
    </section>
  )
}

/** 空状态 / 提示行。 */
function Hint({ children }: { children: ReactNode }) {
  return <p className="px-1 py-6 text-[12px] text-muted-foreground/70">{children}</p>
}

/** Overview：渲染工作区根目录的 README。 */
export function ReadmePanel() {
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
      hint={readme?.exists === true && readme.name !== null ? readme.name : '项目说明'}
      onRefresh={load}
    >
      {loading ? (
        <Hint>正在读取 README…</Hint>
      ) : readme === null ? (
        <Hint>README 仅桌面端可渲染。</Hint>
      ) : !readme.exists ? (
        <Hint>
          工作区根目录下没有 `README.md`。在 `&lt;workspace&gt;/README.md` 写项目说明后会自动出现在这里。
        </Hint>
      ) : (
        <article className="max-w-3xl px-1 pb-8">
          <MarkdownView markdown={readme.body} />
        </article>
      )}
    </PanelShell>
  )
}

/** TimeLine：暂留页面。 */
export function TimelinePanel() {  return (
    <PanelShell icon={ScrollText} title="TimeLine" hint="暂留页面">
      <div className="mt-6 flex flex-col items-center gap-2 rounded-xl border border-dashed border-border/70 px-6 py-12 text-center">
        <ScrollText className="size-6 text-muted-foreground/40" />
        <p className="text-[13px] text-foreground/80">TimeLine 暂留</p>
        <p className="max-w-90 text-[11.5px] leading-5 text-muted-foreground">
          后续会把 Stage 推进、Git 提交、任务完成与评论合并成一条时间轴；当前先保留入口。
        </p>
      </div>
    </PanelShell>
  )
}

/** Stage：读取工作区根目录 `Stage/*.md`。 */
export function StagePanel() {
  const [stages, setStages] = useState<StageFile[]>([])
  const [loading, setLoading] = useState(true)
  const [reading, setReading] = useState<StageFile | null>(null)

  const load = useCallback((): void => {
    setLoading(true)
    void fetchStages()
      .then(setStages)
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    load()
  }, [load])

  return (
    <PanelShell icon={ScrollText} title="Stage" hint="阶段总结" onRefresh={load}>
      {loading ? (
        <Hint>正在读取 Stage 文件夹…</Hint>
      ) : stages.length === 0 ? (
        <Hint>
          工作区根目录下没有 `Stage/*.md`。把阶段文档放到 `&lt;workspace&gt;/Stage/` 后会显示在这里。
        </Hint>
      ) : (
        <ul className="flex flex-col divide-y divide-border/60">
          {stages.map((stage) => (
            <li key={stage.name}>
              <button
                type="button"
                onClick={() => setReading(stage)}
                className="group flex w-full items-start gap-3 px-2 py-2.5 text-left transition-colors hover:bg-accent/40"
              >
                <span className="mt-1 text-[10px] tabular-nums text-muted-foreground/60">
                  {stamp(stage.updatedAt)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-medium">{stage.title}</p>
                  <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-5 text-muted-foreground">
                    {stage.summary}
                  </p>
                </div>
                <span className="mt-1 shrink-0 font-mono text-[9.5px] text-muted-foreground/60">
                  {stage.name}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {reading !== null && (
        <BodyDialog
          title={reading.title}
          uri={`Stage/${reading.name}`}
          load={() => fetchStageBody(reading.name)}
          onClose={() => setReading(null)}
        />
      )}
    </PanelShell>
  )
}

/** Git Tree：提交列表 + worktree。 */
export function GitTreePanel() {
  const [tree, setTree] = useState<GitTree | null>(null)
  const [loading, setLoading] = useState(true)
  const [expanded, setExpanded] = useState<string | null>(null)

  const load = useCallback((): void => {
    setLoading(true)
    void fetchGitTree()
      .then(setTree)
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    load()
  }, [load])

  return (
    <PanelShell
      icon={GitCommitHorizontal}
      title="Git Tree"
      hint={tree?.isRepo === true ? `分支 ${tree.branch ?? 'detached'}` : '仓库提交与 worktree'}
      onRefresh={load}
    >
      {loading ? (
        <Hint>正在读取 Git 信息…</Hint>
      ) : tree === null ? (
        <Hint>Git 信息仅桌面端可用。</Hint>
      ) : !tree.isRepo ? (
        <Hint>
          工作区根目录不是 Git 仓库。
          {tree.error !== null && <span className="block pt-1 text-[10.5px]">{tree.error}</span>}
        </Hint>
      ) : (
        <div className="flex flex-col gap-4 pb-4">
          <section>
            <p className="flex items-center gap-1.5 px-1 pb-1 text-[11px] font-medium text-muted-foreground">
              <GitBranch className="size-3" />
              Worktree · {tree.worktrees.length}
            </p>
            <ul className="flex flex-col divide-y divide-border/60 rounded-lg border border-border/70">
              {tree.worktrees.map((worktree) => (
                <li key={worktree.path} className="flex items-center gap-2 px-2 py-1.5">
                  <span className="truncate font-mono text-[10.5px]">{worktree.path}</span>
                  {worktree.branch !== null && (
                    <Badge
                      variant="secondary"
                      className="h-4 shrink-0 rounded px-1 text-[9.5px] font-normal"
                    >
                      {worktree.branch}
                    </Badge>
                  )}
                  {worktree.detached && (
                    <Badge
                      variant="outline"
                      className="h-4 shrink-0 rounded px-1 text-[9.5px] font-normal text-amber-600"
                    >
                      detached
                    </Badge>
                  )}
                  {worktree.head !== null && (
                    <span className="ml-auto shrink-0 font-mono text-[9.5px] text-muted-foreground/60">
                      {worktree.head.slice(0, 7)}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </section>

          <section>
            <p className="px-1 pb-1 text-[11px] font-medium text-muted-foreground">
              Commits · {tree.commits.length}
            </p>
            <ul className="flex flex-col divide-y divide-border/60">
              {tree.commits.map((commit) => (
                <li key={commit.hash}>
                  <button
                    type="button"
                    onClick={() => setExpanded(expanded === commit.hash ? null : commit.hash)}
                    className="flex w-full items-center gap-2 px-2 py-1.5 text-left transition-colors hover:bg-accent/40"
                  >
                    <span className="shrink-0 font-mono text-[10px] text-muted-foreground/70">
                      {commit.shortHash}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[12.5px]">{commit.subject}</span>
                    {commit.refs.map((ref) => (
                      <Badge
                        key={ref}
                        variant="outline"
                        className="h-4 shrink-0 rounded border-border/80 px-1 text-[9px] font-normal text-muted-foreground"
                      >
                        {ref}
                      </Badge>
                    ))}
                    <span className="w-16 shrink-0 truncate text-right text-[10px] text-muted-foreground/70">
                      {commit.author}
                    </span>
                    <span className="shrink-0 text-[10px] tabular-nums text-muted-foreground/60">
                      {stamp(commit.date)}
                    </span>
                  </button>
                  {expanded === commit.hash && (
                    <div className="px-2 pb-2 font-mono text-[10px] text-muted-foreground">
                      <p>commit {commit.hash}</p>
                      <p>author {commit.author}</p>
                      <p>date {commit.date}</p>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </PanelShell>
  )
}

/** Research：读取 `.agentworkingplane/Research` 的报告。 */
export function ResearchPanel() {
  const [reports, setReports] = useState<ResearchReport[]>([])
  const [loading, setLoading] = useState(true)
  const [reading, setReading] = useState<ResearchReport | null>(null)

  const load = useCallback((): void => {
    setLoading(true)
    void fetchResearchReports()
      .then(setReports)
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    load()
  }, [load])

  return (
    <PanelShell icon={FileText} title="Research" hint="调研文档" onRefresh={load}>
      {loading ? (
        <Hint>正在读取研究报告…</Hint>
      ) : reports.length === 0 ? (
        <Hint>
          还没有研究报告。在侧栏「工作区」弹层里新建报告，会保存到
          `.agentworkingplane/Research/`。
        </Hint>
      ) : (
        <ul className="flex flex-col divide-y divide-border/60">
          {reports.map((report) => (
            <li key={report.id}>
              <button
                type="button"
                onClick={() => setReading(report)}
                className="flex w-full items-start gap-3 px-2 py-2.5 text-left transition-colors hover:bg-accent/40"
              >
                <span className="mt-1 shrink-0 text-[10px] tabular-nums text-muted-foreground/60">
                  {stamp(report.createdAt)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className={cn('truncate text-[13px] font-medium')}>{report.title}</p>
                  <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-5 text-muted-foreground">
                    {report.summary}
                  </p>
                </div>
              </button>
            </li>
          ))}
        </ul>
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
