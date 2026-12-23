import { createRootRoute, createRoute, createRouter, redirect } from '@tanstack/react-router'
import { RootLayout } from '@/components/RootLayout'
import { ViewPage } from '@/routes/ViewPage'
import { isViewId } from '@/domain/views'

/**
 * 路由表（code-based TanStack Router）。
 *
 * - `/` 重定向到「今天」；
 * - `/$view` 是唯一的主视图路由，`?task=<id>` 表示详情面板打开的任务，
 *   这样刷新、前进后退与分享链接都能还原界面状态；
 * - 未知视图统一回落到收件箱。
 */

/** `/$view` 路由允许的搜索参数。 */
export interface ViewSearch {
  task?: string
}

const rootRoute = createRootRoute({
  component: RootLayout,
})

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  beforeLoad: () => {
    throw redirect({ to: '/$view', params: { view: 'today' } })
  },
})

const viewRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/$view',
  validateSearch: (search: Record<string, unknown>): ViewSearch => ({
    task: typeof search.task === 'string' ? search.task : undefined,
  }),
  beforeLoad: ({ params }) => {
    if (!isViewId(params.view)) {
      throw redirect({ to: '/$view', params: { view: 'inbox' } })
    }
  },
  component: ViewPage,
})

const routeTree = rootRoute.addChildren([indexRoute, viewRoute])

/** 全局唯一的路由实例，`main.tsx` 与组件内的 navigate 共用。 */
export const router = createRouter({
  routeTree,
  defaultPreload: 'intent',
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
