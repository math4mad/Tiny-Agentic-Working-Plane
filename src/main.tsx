/**
 * 应用入口：挂载 Redux 与 TanStack Router。
 */
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Provider } from 'react-redux'
import { RouterProvider } from '@tanstack/react-router'
import { MotionConfig } from 'motion/react'
import { store } from '@/store'
import { router } from '@/router'
import './index.css'

/**
 * 应用入口：Redux 承载界面状态与任务数据，路由在两者之间。
 */
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* 遵循系统「减弱动态效果」偏好；动画组件统一走 motion/react。 */}
    <MotionConfig reducedMotion="user">
      <Provider store={store}>
        <RouterProvider router={router} />
      </Provider>
    </MotionConfig>
  </StrictMode>,
)
