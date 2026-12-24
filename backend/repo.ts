/**
 * 项目视图的数据来源：Stage 文档与 Git 仓库信息。
 *
 * Stage：`<workspace root>/Stage/*.md`（只读，不复制进 `.agentworkingplane`）。
 * Git：在工作区根目录执行 `git log` / `git worktree list`，参数以数组传入，
 * 不经过 shell，避免仓库路径被当作命令解释。
 */
import { summarizeMarkdown } from '../src/domain/activity'
import type {
  GitCommit,
  GitTree,
  GitWorktree,
  ReadmeResult,
  StageFile,
} from '../src/shared/repoApi'
import { storagePaths } from './storage'

/** Stage 目录名（位于工作区根目录）。 */
const STAGE_FOLDER = 'Stage'

/** 最多返回的提交数。 */
const MAX_COMMITS = 30

/** 字段分隔符，避免提交标题里的空格干扰解析。 */
const FIELD = '\x1f'

/** Stage 目录绝对路径。 */
function stageDir(): string {
  return `${storagePaths().rootDir}/${STAGE_FOLDER}`
}

/** 校验文件名，阻止路径穿越。 */
function safeStageName(name: string): string {
  const trimmed = name.trim()
  if (!/^[^/\\]+\.md$/.test(trimmed) || trimmed.startsWith('.')) {
    throw new Error('非法的 Stage 文件名')
  }
  return trimmed
}

/** 从 Markdown 里取标题：一级标题优先，否则用文件名。 */
function titleOf(name: string, body: string): string {
  const heading = /^#\s+(.+)$/m.exec(body)
  return heading === null ? name.replace(/\.md$/i, '') : heading[1].trim()
}

/** 读取 Stage 目录下的全部 Markdown 摘要。 */
export async function listStage(): Promise<StageFile[]> {
  let handle: TjsDirHandle
  try {
    handle = await tjs.readDir(stageDir())
  } catch {
    return []
  }

  const files: StageFile[] = []
  try {
    for await (const entry of handle) {
      if (!entry.isFile || !entry.name.toLowerCase().endsWith('.md')) continue
      const path = `${stageDir()}/${entry.name}`
      try {
        const body = new TextDecoder().decode(await tjs.readFile(path))
        const stat = await tjs.stat(path)
        files.push({
          name: entry.name,
          title: titleOf(entry.name, body),
          summary: summarizeMarkdown(body, 100),
          updatedAt: (stat.mtim ?? new Date(0)).toISOString(),
          size: stat.size,
        })
      } catch {
        // 单个文件读失败不影响整个列表。
      }
    }
  } finally {
    await handle.close()
  }

  return files.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
}

/** 读取一份 Stage 文档正文。 */
export async function readStage(name: string): Promise<string> {
  const file = safeStageName(name)
  const bytes = await tjs.readFile(`${stageDir()}/${file}`)
  return new TextDecoder().decode(bytes)
}

/** 读取工作区根目录的 README；找不到时返回 exists=false。 */
export async function readReadme(): Promise<ReadmeResult> {
  for (const name of ['README.md', 'readme.md', 'Readme.md']) {
    try {
      const body = new TextDecoder().decode(await tjs.readFile(`${storagePaths().rootDir}/${name}`))
      return { exists: true, name, body }
    } catch {
      // 继续尝试下一个大小写。
    }
  }
  return { exists: false, name: null, body: '' }
}

/** 执行 git 子命令并收集输出。 */
async function runGit(args: string[]): Promise<{ code: number; out: string; err: string }> {
  const proc = tjs.spawn(['git', ...args], {
    cwd: storagePaths().rootDir,
    stdin: 'ignore',
    stdout: 'pipe',
    stderr: 'pipe',
  })
  const [out, err, status] = await Promise.all([
    proc.stdout === null ? Promise.resolve('') : proc.stdout.text(),
    proc.stderr === null ? Promise.resolve('') : proc.stderr.text(),
    proc.wait(),
  ])
  return { code: status.exit_status, out, err }
}

/** 解析 `git log --pretty` 输出。 */
function parseCommits(out: string): GitCommit[] {
  return out
    .split('\n')
    .filter((line) => line.trim().length > 0)
    .map((line) => {
      const [hash, shortHash, author, seconds, refs, subject] = line.split(FIELD)
      const timestamp = Number(seconds) * 1000
      return {
        hash,
        shortHash,
        author,
        date: Number.isNaN(timestamp) ? new Date(0).toISOString() : new Date(timestamp).toISOString(),
        refs:
          refs === undefined
            ? []
            : refs
                .split(',')
                .map((ref) => ref.trim())
                .filter((ref) => ref.length > 0),
        subject: subject ?? '',
      }
    })
}

/** 解析 `git worktree list --porcelain` 输出。 */
function parseWorktrees(out: string): GitWorktree[] {
  const worktrees: GitWorktree[] = []
  let current: GitWorktree | null = null

  const flush = (): void => {
    if (current !== null) worktrees.push(current)
    current = null
  }

  for (const line of out.split('\n')) {
    if (line.trim().length === 0) {
      flush()
      continue
    }
    const [key, ...rest] = line.split(' ')
    const value = rest.join(' ')
    if (key === 'worktree') {
      flush()
      current = { path: value, head: null, branch: null, bare: false, detached: false }
      continue
    }
    if (current === null) continue
    if (key === 'HEAD') current.head = value
    else if (key === 'branch') current.branch = value.replace(/^refs\/heads\//, '')
    else if (key === 'bare') current.bare = true
    else if (key === 'detached') current.detached = true
  }
  flush()

  return worktrees
}

/** 读取工作区仓库的提交与 worktree。 */
export async function gitTree(): Promise<GitTree> {
  const empty: GitTree = { isRepo: false, branch: null, commits: [], worktrees: [], error: null }
  if (storagePaths().rootDir.length === 0) return { ...empty, error: '工作区尚未初始化' }

  const top = await runGit(['rev-parse', '--show-toplevel'])
  if (top.code !== 0) {
    return { ...empty, error: top.err.trim() || '工作区根目录不是 Git 仓库' }
  }

  const branchRun = await runGit(['rev-parse', '--abbrev-ref', 'HEAD'])
  const branch =
    branchRun.code === 0 && branchRun.out.trim().length > 0 && branchRun.out.trim() !== 'HEAD'
      ? branchRun.out.trim()
      : null

  const log = await runGit([
    'log',
    `--max-count=${MAX_COMMITS}`,
    `--pretty=format:%H${FIELD}%h${FIELD}%an${FIELD}%at${FIELD}%D${FIELD}%s`,
  ])
  if (log.code !== 0) {
    return { ...empty, isRepo: true, branch, error: log.err.trim() || 'git log 失败' }
  }

  const worktreeRun = await runGit(['worktree', 'list', '--porcelain'])

  return {
    isRepo: true,
    branch,
    commits: parseCommits(log.out),
    worktrees: worktreeRun.code === 0 ? parseWorktrees(worktreeRun.out) : [],
    error: null,
  }
}
