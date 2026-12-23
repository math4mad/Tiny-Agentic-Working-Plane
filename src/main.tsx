/**
 * 应用入口：挂载 Redux、React Query 与 TanStack Router 三个全局 Provider。
 */
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Provider } from 'react-redux'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from '@tanstack/react-router'
import { store } from '@/store'
import { router } from '@/router'
import './index.css'

/**
 * 应用入口：Redux（界面状态）在外，React Query（服务端状态）在内，
 * 路由在两者之间。三层顺序固定，新增全局 Provider 时按此顺序插入。
 */
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </Provider>
  </StrictMode>,
)
