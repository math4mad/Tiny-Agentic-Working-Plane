import { configureStore } from '@reduxjs/toolkit'
import { uiReducer } from './uiSlice'

/**
 * Redux store：当前只承载界面内部状态。
 *
 * 服务端状态（任务集合）由 React Query 负责，两者不交叉、不互相镜像。
 */
export const store = configureStore({
  reducer: {
    ui: uiReducer,
  },
})

/** 全局状态类型。 */
export type RootState = ReturnType<typeof store.getState>

/** dispatch 类型，配合 `useAppDispatch` 使用。 */
export type AppDispatch = typeof store.dispatch

/** store 实例类型，配合 `useAppStore` 使用。 */
export type AppStore = typeof store
