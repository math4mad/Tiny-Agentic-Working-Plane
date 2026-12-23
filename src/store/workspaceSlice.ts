/**
 * 工作区切片：Area 与 Project。
 *
 * 任务仍走后端；Area/Project 属于本地组织信息，持久化到 localStorage，
 * 与任务数据解耦，避免扩展后端协议。
 */
import { createSlice, type PayloadAction } from '@reduxjs/toolkit'
import type { Area, Project, WorkspaceState } from '@/domain/workspace'

/** 本地持久化键。 */
const STORAGE_KEY = 'working-plane.workspace.v1'

/** 首次启动的示例工作区，保证项目主页有入口。 */
const SEED_WORKSPACE: WorkspaceState = {
  workspaceId: 'workspace-local',
  areas: [{ id: 'area-product', name: 'Product', createdAt: '2026-01-01T00:00:00.000Z' }],
  projects: [
    {
      id: 'project-working-plane',
      name: 'Tiny-Agentic-Working-Plane',
      areaId: 'area-product',
      description: 'Human-Agent 协作工作台',
      createdAt: '2026-01-01T00:00:00.000Z',
    },
  ],
}

/** 判断值是否像工作区快照。 */
function isWorkspace(value: unknown): value is WorkspaceState {
  if (typeof value !== 'object' || value === null) return false
  const candidate = value as Record<string, unknown>
  return Array.isArray(candidate.areas) && Array.isArray(candidate.projects)
}

/** 旧快照缺少 workspaceId 时补齐并立即落盘，保证 URI 稳定。 */
function withWorkspaceId(state: WorkspaceState): WorkspaceState {
  if (typeof state.workspaceId === 'string' && state.workspaceId.length > 0) return state
  const next: WorkspaceState = { ...state, workspaceId: crypto.randomUUID() }
  saveWorkspace(next)
  return next
}

/** 读取本地工作区；缺失或损坏时回退到示例数据。 */
function loadWorkspace(): WorkspaceState {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored === null) return SEED_WORKSPACE
    const parsed: unknown = JSON.parse(stored)
    return isWorkspace(parsed) ? withWorkspaceId(parsed) : SEED_WORKSPACE
  } catch {
    return SEED_WORKSPACE
  }
}

/** 把工作区写回 localStorage；由 store 订阅调用。 */
export function saveWorkspace(state: WorkspaceState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // 存储不可用（隐私模式等）时保持内存态，不阻断界面。
  }
}

export const workspaceSlice = createSlice({
  name: 'workspace',
  initialState: loadWorkspace(),
  reducers: {
    /** 新建 Area。 */
    areaAdded(state, action: PayloadAction<{ id: string; name: string }>) {
      const area: Area = {
        id: action.payload.id,
        name: action.payload.name.trim(),
        createdAt: new Date().toISOString(),
      }
      if (area.name.length > 0) state.areas.push(area)
    },

    /** 新建项目，可挂到某个 Area 下。 */
    projectAdded(
      state,
      action: PayloadAction<{
        id: string
        name: string
        areaId: string | null
        description?: string
      }>,
    ) {
      const name = action.payload.name.trim()
      if (name.length === 0) return
      const project: Project = {
        id: action.payload.id,
        name,
        areaId: action.payload.areaId,
        description: action.payload.description?.trim() ?? '',
        createdAt: new Date().toISOString(),
      }
      state.projects.push(project)
    },
  },
})

export const workspaceActions = workspaceSlice.actions
export const workspaceReducer = workspaceSlice.reducer
