/**
 * Project 视图页签配置：默认只显示总览与看板，其余页面通过「+」手动添加，
 * 顺序与显示列表按项目持久化到 localStorage。
 */

/** 全部可选的项目页签 id。 */
export const PROJECT_TAB_IDS = [
  'overview',
  'board',
  'list',
  'pending',
  'archive',
  'chat',
  'timeline',
  'stage',
  'git',
  'research',
  'docs',
] as const

/** 项目页签标识。 */
export type ProjectTabId = (typeof PROJECT_TAB_IDS)[number]

/** 新项目默认显示的页签。 */
export const DEFAULT_PROJECT_TABS: readonly ProjectTabId[] = ['overview', 'board']

/** 类型守卫：任意字符串是否为合法页签。 */
export function isProjectTabId(value: unknown): value is ProjectTabId {
  return typeof value === 'string' && (PROJECT_TAB_IDS as readonly string[]).includes(value)
}

/**
 * 清洗持久化的页签列表：只保留合法且不重复的 id；为空或非法时返回 null，
 * 由调用方回退默认页签。
 */
export function normalizeProjectTabs(value: unknown): ProjectTabId[] | null {
  if (!Array.isArray(value)) return null
  const seen = new Set<ProjectTabId>()
  const tabs: ProjectTabId[] = []
  for (const item of value) {
    if (!isProjectTabId(item) || seen.has(item)) continue
    seen.add(item)
    tabs.push(item)
  }
  return tabs.length > 0 ? tabs : null
}
