import { useDispatch, useSelector, useStore } from 'react-redux'
import type { AppDispatch, AppStore, RootState } from './index'

/** 带类型的 dispatch hook。 */
export const useAppDispatch = useDispatch.withTypes<AppDispatch>()

/** 带类型的 selector hook。 */
export const useAppSelector = useSelector.withTypes<RootState>()

/** 需要拿到 store 实例时使用（调试或中间件场景）。 */
export const useAppStore = useStore.withTypes<AppStore>()
