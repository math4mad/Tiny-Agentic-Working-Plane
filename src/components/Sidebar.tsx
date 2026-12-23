/**
 * 左侧导航栏：智能视图、Area/项目入口与外观设置。
 */
import { useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import {
  CalendarDays,
  CheckCircle2,
  Folder,
  FolderPlus,
  Inbox,
  Layers,
  Plus,
  Star,
  Archive,
} from 'lucide-react'
import type { ComponentType } from 'react'
import { AgentStatus } from '@/components/AgentStatus'
import { ScrollArea } from '@/components/ui/scroll-area'
import { ThemeMenu } from '@/components/ThemeMenu'
import { WorkspaceDialog, type WorkspaceDialogMode } from '@/components/WorkspaceDialog'
import { todayIso } from '@/domain/date'
import { VIEW_IDS, VIEW_META, viewCounts, type ViewId } from '@/domain/views'
import type { Project } from '@/domain/workspace'
import { useAppSelector } from '@/store/hooks'
import { selectAllTasks } from '@/store/todoSelectors'
import { selectAreas, selectProjects } from '@/store/workspaceSelectors'

/** 视图图标映射；图标只是装饰，不参与语义。 */
const VIEW_ICONS: Record<ViewId, ComponentType<{ className?: string }>> = {
  inbox: Inbox,
  today: Star,
  upcoming: CalendarDays,
  anytime: Layers,
  someday: Archive,
  logbook: CheckCircle2,
}

/** 单个导航项：路由高亮由 TanStack Router 的 active 状态驱动。 */
function SidebarLink({ view, count }: { view: ViewId; count: number }) {
  const Icon = VIEW_ICONS[view]
  return (
    <Link
      to="/$view"
      params={{ view }}
      search={{}}
      className="flex h-9 items-center gap-2.5 rounded-md px-2.5 text-[15px] text-sidebar-foreground/90 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground data-[status=active]:bg-sidebar-accent data-[status=active]:font-medium data-[status=active]:text-sidebar-accent-foreground"
    >
      <Icon className="size-4 shrink-0 text-primary" />
      <span className="truncate">{VIEW_META[view].label}</span>
      {count > 0 && (
        <span className="ml-auto text-xs tabular-nums text-muted-foreground">{count}</span>
      )}
    </Link>
  )
}

/** 项目入口。 */
function ProjectLink({ project }: { project: Project }) {
  return (
    <Link
      to="/projects/$projectId"
      params={{ projectId: project.id }}
      search={{}}
      className="flex h-8 items-center gap-2 rounded-md px-2.5 text-[13px] text-sidebar-foreground/80 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground data-[status=active]:bg-sidebar-accent data-[status=active]:font-medium data-[status=active]:text-sidebar-accent-foreground"
    >
      <Folder className="size-3.5 shrink-0 text-muted-foreground" />
      <span className="truncate">{project.name}</span>
    </Link>
  )
}

/** 左侧导航栏：智能视图 + Area/项目 + 底部 Agent 与外观。 */
export function Sidebar() {
  const tasks = useAppSelector(selectAllTasks)
  const areas = useAppSelector(selectAreas)
  const projects = useAppSelector(selectProjects)
  const counts = viewCounts(tasks, todayIso())
  const navigate = useNavigate()
  const [dialog, setDialog] = useState<WorkspaceDialogMode | null>(null)

  const ungrouped = projects.filter(
    (project) => project.areaId === null || !areas.some((area) => area.id === project.areaId),
  )

  return (
    <aside className="flex w-60 shrink-0 flex-col border-r border-sidebar-border bg-sidebar">
      <div className="px-4 pt-4 pb-3">
        <p className="text-[13px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
          Working Plane
        </p>
        <p className="mt-0.5 text-xs text-muted-foreground">Human · Agent 协作工作台</p>
      </div>

      <ScrollArea className="min-h-0 flex-1 px-2">
        <nav className="flex flex-col gap-0.5 pb-2">
          {VIEW_IDS.map((view) => (
            <SidebarLink key={view} view={view} count={counts[view]} />
          ))}
        </nav>

        <div className="mt-2 border-t border-sidebar-border/70 px-1 pt-2">
          <div className="flex items-center justify-between px-1.5 pb-1">
            <span className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
              项目
            </span>
            <div className="flex items-center">
              <button
                type="button"
                aria-label="新建 Area"
                title="新建 Area"
                className="flex size-6 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground"
                onClick={() => setDialog('area')}
              >
                <Plus className="size-3.5" />
              </button>
              <button
                type="button"
                aria-label="新建项目"
                title="新建项目"
                className="flex size-6 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground"
                onClick={() => setDialog('project')}
              >
                <FolderPlus className="size-3.5" />
              </button>
            </div>
          </div>

          {areas.map((area) => {
            const areaProjects = projects.filter((project) => project.areaId === area.id)
            return (
              <div key={area.id} className="mb-1">
                <p className="px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
                  {area.name}
                </p>
                {areaProjects.length === 0 ? (
                  <p className="px-2.5 pb-1 text-[11px] text-muted-foreground/50">暂无项目</p>
                ) : (
                  areaProjects.map((project) => <ProjectLink key={project.id} project={project} />)
                )}
              </div>
            )
          })}

          {ungrouped.length > 0 && (
            <div className="mb-1">
              <p className="px-2.5 py-1 text-[11px] font-medium text-muted-foreground">未分组</p>
              {ungrouped.map((project) => (
                <ProjectLink key={project.id} project={project} />
              ))}
            </div>
          )}
        </div>
      </ScrollArea>

      <AgentStatus />

      <div className="border-t border-sidebar-border p-2">
        <ThemeMenu />
      </div>

      {dialog !== null && (
        <WorkspaceDialog
          mode={dialog}
          onClose={() => setDialog(null)}
          onCreated={(id, mode) => {
            if (mode === 'project') {
              void navigate({ to: '/projects/$projectId', params: { projectId: id }, search: {} })
            }
          }}
        />
      )}
    </aside>
  )
}
