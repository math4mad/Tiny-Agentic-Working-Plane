/**
 * 工作区选择器：Area / Project 读取入口。
 */
import { createSelector } from '@reduxjs/toolkit'
import type { WorkspaceState } from '@/domain/workspace'

interface WorkspaceRoot {
  workspace: WorkspaceState
}

const selectWorkspace = (state: WorkspaceRoot) => state.workspace

/** 全部 Area。 */
export const selectAreas = createSelector([selectWorkspace], (workspace) => workspace.areas)

/** 当前工作区 id，用于 Task URI。 */
export const selectWorkspaceId = createSelector(
  [selectWorkspace],
  (workspace) => workspace.workspaceId,
)

/** 全部项目。 */
export const selectProjects = createSelector([selectWorkspace], (workspace) => workspace.projects)

/** 按 id 读取项目。 */
export const selectProjectById =
  (id: string) =>
  (state: WorkspaceRoot) =>
    state.workspace.projects.find((project) => project.id === id) ?? null

/** 按 id 读取 Area。 */
export const selectAreaById =
  (id: string | null) =>
  (state: WorkspaceRoot) =>
    id === null ? null : (state.workspace.areas.find((area) => area.id === id) ?? null)
