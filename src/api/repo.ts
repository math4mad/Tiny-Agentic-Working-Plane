/**
 * Stage 文档与 Git 仓库信息（仅桌面端）。
 */
import { callBackend } from '@/lib/backend'
import {
  REPO_API,
  type GitTree,
  type ReadmeResult,
  type StageFile,
  type StageListResult,
  type StageReadInput,
  type StageReadResult,
} from '@/shared/repoApi'

/** 读取 Stage 目录列表。 */
export async function fetchStages(): Promise<StageFile[]> {
  const remote = await callBackend<StageListResult>(REPO_API.stageList, {})
  return remote?.stages ?? []
}

/** 读取 Stage 正文。 */
export async function fetchStageBody(name: string): Promise<string> {
  const remote = await callBackend<StageReadResult>(REPO_API.stageRead, {
    name,
  } satisfies StageReadInput)
  if (!remote) throw new Error('Stage 文档仅桌面端可用')
  return remote.body
}

/** 读取 Git 提交与 worktree。 */
export async function fetchGitTree(): Promise<GitTree | null> {
  return callBackend<GitTree>(REPO_API.gitTree, {})
}

/** 读取工作区根目录 README。 */
export async function fetchReadme(): Promise<ReadmeResult | null> {
  return callBackend<ReadmeResult>(REPO_API.readme, {})
}
