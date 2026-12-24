/**
 * 工作区 / 上下文地图 / 研究报告 API（客户端契约层）。
 *
 * 这些能力只在桌面端可用；浏览器预览返回 `null` 或空集合，由界面提示「仅桌面端」。
 */
import { callBackend } from '@/lib/backend'
import {
  WORKSPACE_API,
  type ContextMap,
  type ContextResult,
  type ResearchCreateInput,
  type ResearchCreateResult,
  type ResearchListResult,
  type ResearchReadInput,
  type ResearchReadResult,
  type ResearchReport,
  type SetRootInput,
  type WorkspaceInfo,
} from '@/shared/workspaceApi'

/** 读取工作区信息。 */
export async function fetchWorkspaceInfo(): Promise<WorkspaceInfo | null> {
  return callBackend<WorkspaceInfo>(WORKSPACE_API.info, {})
}

/** 切换工作区根目录。 */
export async function changeWorkspaceRoot(root: string): Promise<WorkspaceInfo | null> {
  return callBackend<WorkspaceInfo>(WORKSPACE_API.setRoot, { root } satisfies SetRootInput)
}

/** 读取（并重建）上下文地图。 */
export async function fetchContextMap(): Promise<ContextMap | null> {
  const remote = await callBackend<ContextResult>(WORKSPACE_API.context, {})
  return remote?.context ?? null
}

/** 读取研究报告列表。 */
export async function fetchResearchReports(): Promise<ResearchReport[]> {
  const remote = await callBackend<ResearchListResult>(WORKSPACE_API.researchList, {})
  return remote?.reports ?? []
}

/** 新建研究报告。 */
export async function createResearchReport(
  input: ResearchCreateInput,
): Promise<ResearchReport> {
  const remote = await callBackend<ResearchCreateResult>(WORKSPACE_API.researchCreate, input)
  if (!remote) throw new Error('研究报告仅桌面端可用')
  return remote.report
}

/** 读取报告正文。 */
export async function fetchResearchBody(id: string): Promise<string> {
  const remote = await callBackend<ResearchReadResult>(WORKSPACE_API.researchRead, {
    id,
  } satisfies ResearchReadInput)
  if (!remote) throw new Error('研究报告仅桌面端可用')
  return remote.body
}
