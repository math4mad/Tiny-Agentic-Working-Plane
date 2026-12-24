/**
 * Git Tree 页签：展示工作区仓库的 worktree 与提交列表，点击提交可展开完整信息。
 */
import { useCallback, useEffect, useState } from 'react'
import { GitBranch, GitCommitHorizontal } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { fetchGitTree } from '@/api/repo'
import { useT } from '@/i18n'
import type { GitTree } from '@/shared/repoApi'
import { Hint, PanelShell, stamp } from './ProjectPanels'

/** Git Tree：提交列表 + worktree。 */
export function GitTreePanel() {
  const { t } = useT()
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
      hint={
        tree?.isRepo === true
          ? t('{{commits}} 提交 · {{worktrees}} worktree · 分支 {{branch}}', {
              commits: tree.commits.length,
              worktrees: tree.worktrees.length,
              branch: tree.branch ?? 'detached',
            })
          : t('仓库提交与 worktree')
      }
      onRefresh={load}
    >
      {loading ? (
        <Hint>{t('正在读取 Git 信息…')}</Hint>
      ) : tree === null ? (
        <Hint>{t('Git 信息仅桌面端可用。')}</Hint>
      ) : !tree.isRepo ? (
        <Hint>
          {t('工作区根目录不是 Git 仓库。')}
          {tree.error !== null && <span className="block pt-1 text-[10.5px]">{tree.error}</span>}
        </Hint>
      ) : (
        <div className="flex flex-col gap-3 pb-2">
          <section>
            <p className="flex items-center gap-1.5 px-2 pt-1 pb-1 text-[11px] font-medium text-muted-foreground">
              <GitBranch className="size-3" />
              Worktree · {tree.worktrees.length}
            </p>
            <ul className="flex flex-col divide-y divide-border/60 rounded-xl border border-border/70 bg-background/35">
              {tree.worktrees.map((worktree) => (
                <li key={worktree.path} className="flex items-center gap-2 px-2.5 py-1.5">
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
            <p className="px-2 pb-1 text-[11px] font-medium text-muted-foreground">
              Commits · {tree.commits.length}
            </p>
            <ul className="flex flex-col divide-y divide-border/60">
              {tree.commits.map((commit) => (
                <li key={commit.hash}>
                  <button
                    type="button"
                    onClick={() => setExpanded(expanded === commit.hash ? null : commit.hash)}
                    className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-accent/55"
                  >
                    <span className="shrink-0 font-mono text-[10px] text-muted-foreground/70">
                      {commit.shortHash}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[12.5px]">{commit.subject}</span>
                    {commit.refs.map((ref) => (
                      <Badge
                        key={ref}
                        variant="outline"
                        className="h-4 shrink-0 rounded border-primary/25 px-1 text-[9px] font-normal text-primary"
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
