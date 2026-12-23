import { configureStore } from '@reduxjs/toolkit'
import createSagaMiddleware from 'redux-saga'
import { todoReducer } from './todoSlice'
import { todoSaga } from './todoSaga'
import { uiReducer } from './uiSlice'

/**
 * Redux store：任务数据与界面状态都在这里。
 *
 * 任务写路径由 redux-saga 负责（见 `todoSaga`），组件不直接调用 API。
 */
const sagaMiddleware = createSagaMiddleware()

export const store = configureStore({
  reducer: {
    ui: uiReducer,
    todo: todoReducer,
  },
  middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(sagaMiddleware),
})

sagaMiddleware.run(todoSaga)

/** 全局状态类型。 */
export type RootState = ReturnType<typeof store.getState>

/** dispatch 类型，配合 `useAppDispatch` 使用。 */
export type AppDispatch = typeof store.dispatch

/** store 实例类型，配合 `useAppStore` 使用。 */
export type AppStore = typeof store
