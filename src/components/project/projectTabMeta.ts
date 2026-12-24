/**
 * Project 页签的展示元数据：图标、标题与「添加视图」预览说明。
 */
import {
  Archive,
  BookOpen,
  Clock3,
  FileText,
  GitCommitHorizontal,
  LayoutDashboard,
  List,
  MessageSquare,
  ScrollText,
  SquareKanban,
  type LucideIcon,
} from 'lucide-react'
import type { ProjectTabId } from '@/domain/projectTabs'

/** 单个 Project 页签定义。 */
export interface ProjectTabDef {
  id: ProjectTabId
  label: string
  hint: string
  icon: LucideIcon
}

/** 全部页签元数据；数组顺序同时作为「添加视图」选择器的展示顺序。 */
export const PROJECT_TAB_DEFS: ReadonlyArray<ProjectTabDef> = [
  {
    id: 'overview',
    label: 'Overview 项目总览',
    hint: '项目 README 与概览',
    icon: LayoutDashboard,
  },
  {
    id: 'board',
    label: 'Board 看板',
    hint: '按状态查看任务卡与拖拽换列',
    icon: SquareKanban,
  },
  {
    id: 'list',
    label: 'List 列表',
    hint: '按状态筛选并快速添加任务',
    icon: List,
  },
  {
    id: 'pending',
    label: 'Pending 暂缓',
    hint: '提出了但现在不需要执行的任务',
    icon: Clock3,
  },
  {
    id: 'archive',
    label: '归档完成',
    hint: '已完成并归档的任务记录',
    icon: Archive,
  },
  {
    id: 'chat',
    label: 'Chat 对话',
    hint: '与常驻 Agent 围绕项目任务对话',
    icon: MessageSquare,
  },
  {
    id: 'timeline',
    label: 'TimeLine',
    hint: '项目时间线（暂留）',
    icon: ScrollText,
  },
  {
    id: 'stage',
    label: 'Stage 阶段总结',
    hint: '读取工作区 Stage/*.md 阶段文档',
    icon: ScrollText,
  },
  {
    id: 'git',
    label: 'Git Tree',
    hint: '查看仓库提交与 worktree',
    icon: GitCommitHorizontal,
  },
  {
    id: 'research',
    label: 'Research 调研文档',
    hint: '读取 .agentworkingplane/Research 研究报告',
    icon: FileText,
  },
  {
    id: 'docs',
    label: 'API 文档',
    hint: 'TypeDoc 生成的静态接口文档',
    icon: BookOpen,
  },
]

/** 按 id 索引的页签元数据。 */
export const PROJECT_TAB_META: Record<ProjectTabId, ProjectTabDef> = Object.fromEntries(
  PROJECT_TAB_DEFS.map((def) => [def.id, def]),
) as Record<ProjectTabId, ProjectTabDef>
