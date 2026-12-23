/**
 * 任务选择器：组件只通过这里读取任务数据。
 *
 * `selectAllTasks` 用 reselect 缓存结果，避免每次 store 更新都产生新数组
 * 触发无关组件重渲染。
 */
import { createSelector } from '@reduxjs/toolkit'
import type { Task } from '@/domain/task'
import type { TodoState } from './todoSlice'

/** 只依赖 `todo` 切片的最小状态形状，避免与 store 形成循环依赖。 */
interface TodoRoot {
  todo: TodoState
}

/** 任务实体表。 */
const selectEntities = (state: TodoRoot) => state.todo.entities

/** 全部任务，顺序与 `entities.ids` 一致。 */
export const selectAllTasks = createSelector([selectEntities], (entities): Task[] =>
  entities.ids.map((id) => entities.byId[id]),
)

/** 同步状态（加载中、错误、待写入数量）。 */
export const selectSync = (state: TodoRoot) => state.todo.sync
