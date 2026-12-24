/**
 * 根布局：一屏高度的左右分栏骨架。
 */
import { useEffect } from 'react'
import { Outlet } from '@tanstack/react-router'
import { Sidebar } from '@/components/Sidebar'
import { ResidentAgentPanel } from '@/components/agent/ResidentAgentPanel'
import { SettingsPanel } from '@/components/settings/SettingsPanel'
import { useAgentRuntime } from '@/hooks/useAgentRuntime'
import { useAppearance } from '@/hooks/useAppearance'
import { useAppDispatch } from '@/store/hooks'
import { agentActions } from '@/store/agentSlice'
import { todoActions } from '@/store/todoSlice'
import { uiActions } from '@/store/uiSlice'

/**
 * 根布局：左侧导航 + 右侧内容出口。
 * 整个应用固定为一屏高度，滚动只发生在内部列表区域。
 */
export function RootLayout() {
  const dispatch = useAppDispatch()
  useAppearance()
  useAgentRuntime()

  // 应用启动即加载任务；StrictMode 下的重复请求由 takeLatest 合并。
  useEffect(() => {
    dispatch(todoActions.loadRequested())
  }, [dispatch])

  // ⌘, / Ctrl+, 打开设置面板；⌘J / Ctrl+J 切换常驻 Agent 面板。
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if ((event.metaKey || event.ctrlKey) && event.key === ',') {
        event.preventDefault()
        dispatch(uiActions.settingsOpened())
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'j') {
        event.preventDefault()
        dispatch(agentActions.panelToggled())
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [dispatch])

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-background text-foreground">
      <Sidebar />
      <Outlet />
      <ResidentAgentPanel />
      <SettingsPanel />
    </div>
  )
}
