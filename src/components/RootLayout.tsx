/**
 * 根布局：一屏高度的左右分栏骨架。
 */
import { Outlet } from '@tanstack/react-router'
import { Sidebar } from '@/components/Sidebar'
import { useAppearance } from '@/hooks/useAppearance'

/**
 * 根布局：左侧导航 + 右侧内容出口。
 * 整个应用固定为一屏高度，滚动只发生在内部列表区域。
 */
export function RootLayout() {
  useAppearance()

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-background text-foreground">
      <Sidebar />
      <Outlet />
    </div>
  )
}
