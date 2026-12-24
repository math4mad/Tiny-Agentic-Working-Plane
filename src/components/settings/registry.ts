/**
 * 设置面板的分区注册表：导航与搜索都从这里读取，新增分区只需追加一项。
 */
import { BookOpen, Bot, Languages, MonitorCog, Plug, Settings2, type LucideIcon } from 'lucide-react'
import type { TranslateTextFn } from '@/i18n'
import type { SettingsSectionId } from '@/store/uiSlice'

/** 设置分区的分组 id。 */
export type SettingsGroupId = 'preferences' | 'workspace' | 'integration'

/** 导航分组定义。 */
export interface SettingsGroupDef {
  id: SettingsGroupId
  label: string
}

/** 单个设置分区定义。 */
export interface SettingsSectionDef {
  id: SettingsSectionId
  label: string
  group: SettingsGroupId
  hint: string
  icon: LucideIcon
  /** 搜索命中的补充关键词（例如「深色」「主题」「MCP」）。 */
  keywords: string[]
}

/** 导航分组顺序。 */
export const SETTINGS_GROUPS: ReadonlyArray<SettingsGroupDef> = [
  { id: 'preferences', label: '偏好' },
  { id: 'workspace', label: '工作区' },
  { id: 'integration', label: '集成' },
]

/** 全部设置分区。 */
export const SETTINGS_SECTIONS: ReadonlyArray<SettingsSectionDef> = [
  {
    id: 'appearance',
    label: '外观',
    group: 'preferences',
    hint: '主题、配色、字号与对比度',
    icon: MonitorCog,
    keywords: ['主题', '配色', '调色板', '字号', '对比度', '深色', '浅色', 'theme', 'palette', 'appearance'],
  },
  {
    id: 'language',
    label: '语言',
    group: 'preferences',
    hint: '只翻译应用界面，你写的内容保持原文。',
    icon: Languages,
    keywords: ['中文', '英文', '语言', '界面', '翻译', 'language', 'english', 'chinese', 'locale'],
  },
  {
    id: 'workspace',
    label: '工作区',
    group: 'workspace',
    hint: '仓库目录、上下文地图与研究报告',
    icon: Settings2,
    keywords: ['目录', '仓库', '上下文', '地图', 'Research', '路径', 'workspace'],
  },
  {
    id: 'agent',
    label: 'Agent 连接',
    group: 'integration',
    hint: 'MCP 状态、调用统计与客户端配置',
    icon: Plug,
    keywords: ['MCP', 'Agent', '连接', '工具', '配置', '调用'],
  },
  {
    id: 'resident',
    label: '常驻 Agent',
    group: 'integration',
    hint: 'pi 常驻助手、权限档位与模型',
    icon: Bot,
    keywords: ['pi', '常驻', '助手', '对话', '权限', '模型', 'Agent', 'resident'],
  },
  {
    id: 'docs',
    label: 'API 文档',
    group: 'integration',
    hint: 'TypeDoc 接口文档与本地静态网页入口',
    icon: BookOpen,
    keywords: ['API', '文档', 'TypeDoc', 'docs', '接口', '参考', 'reference', '静态网页'],
  },
]

/** 按关键词过滤设置分区；空查询返回全部分区（按当前语言翻译后匹配）。 */
export function filterSettingsSections(query: string, t: TranslateTextFn): SettingsSectionDef[] {
  const keyword = query.trim().toLowerCase()
  if (keyword.length === 0) return [...SETTINGS_SECTIONS]
  return SETTINGS_SECTIONS.filter((section) => {
    const haystack = [section.label, section.hint, ...section.keywords]
      .map((text) => t(text))
      .join(' ')
      .toLowerCase()
    return haystack.includes(keyword)
  })
}
