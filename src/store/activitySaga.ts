/**
 * 协作记录的副作用层：加载、新建、更新都经过这里。
 */
import { all, call, put, takeEvery, takeLatest } from 'redux-saga/effects'
import * as api from '@/api/activity'
import type { Memo, Review, Submission, TaskActivity } from '@/domain/activity'
import { activityActions, type ActivityState } from './activitySlice'

/** 把未知异常转换成可展示的中文消息。 */
function errorMessage(cause: unknown): string {
  return cause instanceof Error ? cause.message : '操作失败，请稍后重试'
}

/** 加载某任务的协作记录。 */
function* loadActivity(action: ReturnType<typeof activityActions.loadRequested>) {
  const taskId = action.payload
  try {
    const activity = (yield call(api.fetchActivity, taskId)) as TaskActivity
    yield put(activityActions.loadSucceeded({ taskId, activity }))
  } catch (cause) {
    yield put(activityActions.loadFailed({ taskId, message: errorMessage(cause) }))
  }
}

/** 新建备忘录。 */
function* createMemo(action: ReturnType<typeof activityActions.memoCreateRequested>) {
  const input = action.payload
  try {
    const memo = (yield call(api.addMemo, input)) as Memo
    yield put(activityActions.memoWritten({ taskId: input.taskId, memo }))
  } catch (cause) {
    yield put(activityActions.writeFailed({ taskId: input.taskId, message: errorMessage(cause) }))
  }
}

/** 更新备忘录。 */
function* updateMemo(action: ReturnType<typeof activityActions.memoUpdateRequested>) {
  const input = action.payload
  try {
    const memo = (yield call(api.saveMemo, input)) as Memo
    yield put(activityActions.memoWritten({ taskId: input.taskId, memo }))
  } catch (cause) {
    yield put(activityActions.writeFailed({ taskId: input.taskId, message: errorMessage(cause) }))
  }
}

/** 新增提交记录。 */
function* createSubmission(
  action: ReturnType<typeof activityActions.submissionCreateRequested>,
) {
  const input = action.payload
  try {
    const submission = (yield call(api.addSubmission, input)) as Submission
    yield put(activityActions.submissionWritten({ taskId: input.taskId, submission }))
  } catch (cause) {
    yield put(activityActions.writeFailed({ taskId: input.taskId, message: errorMessage(cause) }))
  }
}

/** 新增评论。 */
function* createReview(action: ReturnType<typeof activityActions.reviewCreateRequested>) {
  const input = action.payload
  try {
    const review = (yield call(api.addReview, input)) as Review
    yield put(activityActions.reviewWritten({ taskId: input.taskId, review }))
  } catch (cause) {
    yield put(activityActions.writeFailed({ taskId: input.taskId, message: errorMessage(cause) }))
  }
}

/** 删除一条协作记录。 */
function* deleteActivity(action: ReturnType<typeof activityActions.deleteRequested>) {
  const { taskId, kind, id } = action.payload
  try {
    yield call(api.removeActivity, kind, id)
    yield put(activityActions.activityDeleted({ taskId, kind, id }))
  } catch (cause) {
    yield put(activityActions.writeFailed({ taskId, message: errorMessage(cause) }))
  }
}

/** 协作记录 Saga。 */
export function* activitySaga() {
  yield all([
    takeLatest(activityActions.loadRequested.type, loadActivity),
    takeEvery(activityActions.memoCreateRequested.type, createMemo),
    takeEvery(activityActions.memoUpdateRequested.type, updateMemo),
    takeEvery(activityActions.submissionCreateRequested.type, createSubmission),
    takeEvery(activityActions.reviewCreateRequested.type, createReview),
    takeEvery(activityActions.deleteRequested.type, deleteActivity),
  ])
}

/** 选择器用到的根状态片段类型。 */
export type ActivityRoot = { activity: ActivityState }
