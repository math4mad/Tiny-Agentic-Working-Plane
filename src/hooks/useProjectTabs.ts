/**
 * 项目页签配置 Hook：按项目 id 读取 / 保存页签列表、顺序与增删移动。
 */
import { useCallback, useEffect, useState } from 'react'
import {
  DEFAULT_PROJECT_TABS,
  normalizeProjectTabs,
  type ProjectTabId,
} from '@/domain/projectTabs'

/** localStorage 键：`{ [projectId]: ProjectTabId[] }`。 */
const STORAGE_KEY = 'working-plane.project-tabs.v1'

type ProjectTabMap = Record<string, ProjectTabId[]>

/** 读取全部项目的页签配置；损坏时返回空表。 */
function readMap(): ProjectTabMap {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw === null) return {}
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return {}
    const result: ProjectTabMap = {}
    for (const [projectId, value] of Object.entries(parsed as Record<string, unknown>)) {
      const normalized = normalizeProjectTabs(value)
      if (normalized !== null) result[projectId] = normalized
    }
    return result
  } catch {
    return {}
  }
}

/** 读取单个项目的页签；未配置时回退默认（总览 + 看板）。 */
export function loadProjectTabs(projectId: string): ProjectTabId[] {
  return readMap()[projectId] ?? [...DEFAULT_PROJECT_TABS]
}

/** 保存单个项目的页签配置。 */
function saveProjectTabs(projectId: string, tabs: ProjectTabId[]): void {
  try {
    const map = readMap()
    map[projectId] = tabs
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map))
  } catch {
    // 存储不可用时保持内存态，不阻断界面。
  }
}

/** 项目页签配置操作集合。 */
export interface ProjectTabsState {
  tabs: ProjectTabId[]
  addTab: (id: ProjectTabId) => void
  removeTab: (id: ProjectTabId) => void
  moveTab: (id: ProjectTabId, offset: -1 | 1) => void
  reorderTabs: (fromId: ProjectTabId, toId: ProjectTabId) => void
}

/** 管理当前项目的可见页签及顺序。 */
export function useProjectTabs(projectId: string): ProjectTabsState {
  const [tabs, setTabs] = useState<ProjectTabId[]>(() => loadProjectTabs(projectId))

  useEffect(() => {
    setTabs(loadProjectTabs(projectId))
  }, [projectId])

  const commit = useCallback(
    (next: ProjectTabId[]) => {
      setTabs(next)
      saveProjectTabs(projectId, next)
    },
    [projectId],
  )

  const addTab = useCallback(
    (id: ProjectTabId) => {
      if (tabs.includes(id)) return
      commit([...tabs, id])
    },
    [commit, tabs],
  )

  const removeTab = useCallback(
    (id: ProjectTabId) => {
      if (tabs.length <= 1) return
      commit(tabs.filter((tab) => tab !== id))
    },
    [commit, tabs],
  )

  const moveTab = useCallback(
    (id: ProjectTabId, offset: -1 | 1) => {
      const from = tabs.indexOf(id)
      const to = from + offset
      if (from < 0 || to < 0 || to >= tabs.length) return
      const next = [...tabs]
      const [item] = next.splice(from, 1)
      next.splice(to, 0, item)
      commit(next)
    },
    [commit, tabs],
  )

  const reorderTabs = useCallback(
    (fromId: ProjectTabId, toId: ProjectTabId) => {
      if (fromId === toId) return
      const from = tabs.indexOf(fromId)
      const to = tabs.indexOf(toId)
      if (from < 0 || to < 0) return
      const next = [...tabs]
      const [item] = next.splice(from, 1)
      next.splice(to, 0, item)
      commit(next)
    },
    [commit, tabs],
  )

  return { tabs, addTab, removeTab, moveTab, reorderTabs }
}
