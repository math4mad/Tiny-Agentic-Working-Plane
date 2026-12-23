/**
 * 任务读写的副作用层（redux-saga）。
 *
 * 组件只 dispatch 请求 action；这里负责调用 API、转换结果并回写切片，
 * 让 UI 与网络解耦，也便于后续接入 MCP 推送或离线队列。
 */
import { all, call, put, takeEvery, takeLatest } from 'redux-saga/effects'
import * as api from '@/api/tasks'
import type { Task } from '@/domain/task'
import { todoActions } from './todoSlice'

/** 把未知异常转换成可展示的中文消息。 */
function errorMessage(cause: unknown): string {
  return cause instanceof Error ? cause.message : '操作失败，请稍后重试'
}

/** 加载任务集合。 */
function* loadTasks() {
  try {
    const tasks = (yield call(api.fetchTasks)) as Task[]
    yield put(todoActions.loadSucceeded(tasks))
  } catch (cause) {
    yield put(todoActions.loadFailed(errorMessage(cause)))
  }
}

/** 创建任务。 */
function* createTask(action: ReturnType<typeof todoActions.createRequested>) {
  const { requestId, draft } = action.payload
  try {
    const task = (yield call(api.createTask, draft)) as Task
    yield put(todoActions.writeSucceeded({ requestId, task }))
  } catch (cause) {
    yield put(todoActions.writeFailed({ requestId, message: errorMessage(cause) }))
  }
}

/** 局部更新任务。 */
function* updateTask(action: ReturnType<typeof todoActions.updateRequested>) {
  const { requestId, id, patch } = action.payload
  try {
    const task = (yield call(api.updateTask, id, patch)) as Task
    yield put(todoActions.writeSucceeded({ requestId, task }))
  } catch (cause) {
    yield put(todoActions.writeFailed({ requestId, message: errorMessage(cause) }))
  }
}

/** 删除任务。 */
function* deleteTask(action: ReturnType<typeof todoActions.deleteRequested>) {
  const { requestId, id } = action.payload
  try {
    yield call(api.removeTask, id)
    yield put(todoActions.deleteSucceeded({ requestId, id }))
  } catch (cause) {
    yield put(todoActions.writeFailed({ requestId, message: errorMessage(cause) }))
  }
}

/** 根 Saga：加载用 takeLatest，写操作用 takeEvery 保证逐条落盘。 */
export function* todoSaga() {
  yield all([
    takeLatest(todoActions.loadRequested.type, loadTasks),
    takeEvery(todoActions.createRequested.type, createTask),
    takeEvery(todoActions.updateRequested.type, updateTask),
    takeEvery(todoActions.deleteRequested.type, deleteTask),
  ])
}
