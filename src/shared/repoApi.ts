/**
 * 项目视图：Stage 文档与 Git 仓库信息的共享契约。
 */
export const REPO_API = {
  stageList: 'repo:stage:list',
  stageRead: 'repo:stage:read',
  gitTree: 'repo:git:tree',
  readme: 'repo:readme',
} as const

/** 工作区 README。 */
export interface ReadmeResult {
  exists: boolean
  name: string | null
  body: string
}

/** Stage 目录里的一份文档元数据。 */
export interface StageFile {
  /** 文件名（含 `.md`），同时作为读取键。 */
  name: string
  title: string
  summary: string
  updatedAt: string
  size: number
}

/** Stage 列表。 */
export interface StageListResult {
  stages: StageFile[]
}

/** 读取 Stage 正文。 */
export interface StageReadInput {
  name: string
}

/** Stage 正文返回。 */
export interface StageReadResult {
  body: string
}

/** 一条提交。 */
export interface GitCommit {
  hash: string
  shortHash: string
  author: string
  /** ISO 时间。 */
  date: string
  /** 分支 / 标签等装饰。 */
  refs: string[]
  subject: string
}

/** 一个 worktree。 */
export interface GitWorktree {
  path: string
  head: string | null
  branch: string | null
  bare: boolean
  detached: boolean
}

/** Git 树：提交 + worktree。 */
export interface GitTree {
  isRepo: boolean
  /** 当前分支名；detached 时为 null。 */
  branch: string | null
  commits: GitCommit[]
  worktrees: GitWorktree[]
  error: string | null
}
