/**
 * 工作区 / 上下文地图 / 研究报告的共享契约。
 */
/** 后端 API 方法名。 */
export const WORKSPACE_API = {
  info: 'workspace:info',
  setRoot: 'workspace:root:set',
  context: 'workspace:context',
  researchList: 'research:list',
  researchCreate: 'research:create',
  researchRead: 'research:read',
} as const

/** 工作区信息。 */
export interface WorkspaceInfo {
  rootDir: string
  dataDir: string
  workspaceId: string
  name: string
}

/** 研究报告元数据。 */
export interface ResearchReport {
  id: string
  title: string
  summary: string
  file: string
  createdAt: string
}

/** 上下文条目类型。 */
export type ContextKind = 'task-note' | 'memo' | 'review' | 'research'

/** 一条可渐进披露的上下文。 */
export interface ContextEntry {
  id: string
  kind: ContextKind
  taskId: string | null
  title: string
  summary: string
  uri: string
  path: string | null
  updatedAt: string
}

/** context-map.json 结构。 */
export interface ContextMap {
  version: number
  generatedAt: string
  entries: ContextEntry[]
}

/** 切换工作区根目录。 */
export interface SetRootInput {
  root: string
}

/** 新建研究报告。 */
export interface ResearchCreateInput {
  title: string
  body: string
}

/** 新建研究报告的返回。 */
export interface ResearchCreateResult {
  report: ResearchReport
}

/** 报告列表。 */
export interface ResearchListResult {
  reports: ResearchReport[]
}

/** 读取报告正文。 */
export interface ResearchReadInput {
  id: string
}

/** 报告正文返回。 */
export interface ResearchReadResult {
  body: string
}

/** 上下文地图返回。 */
export interface ContextResult {
  context: ContextMap
}
