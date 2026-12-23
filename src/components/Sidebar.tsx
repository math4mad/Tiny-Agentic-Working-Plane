/**
 * 左侧导航栏：六个视图入口与外观设置。
 */
import { Link } from '@tanstack/react-router'
import { CalendarDays, CheckCircle2, Inbox, Layers, Star, Archive } from 'lucide-react'
import type { ComponentType } from 'react'
import { ScrollArea } from '@/components/ui/scroll-area'
import { AgentStatus } from '@/components/AgentStatus'
import { ThemeMenu } from '@/components/ThemeMenu'
import { todayIso } from '@/domain/date'
import { VIEW_IDS, VIEW_META, viewCounts, type ViewId } from '@/domain/views'
import { useAppSelector } from '@/store/hooks'
import { selectAllTasks } from '@/store/todoSelectors'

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

/** 左侧导航栏：六个视图 + 底部外观设置。 */
export function Sidebar() {
  const tasks = useAppSelector(selectAllTasks)
  const counts = viewCounts(tasks, todayIso())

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
      </ScrollArea>

      <AgentStatus />

      <div className="border-t border-sidebar-border p-2">
        <ThemeMenu />
      </div>
    </aside>
  )
}
