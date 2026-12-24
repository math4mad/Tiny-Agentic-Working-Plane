/**
 * 协作记录切片：按任务缓存备忘录、提交与评论。
 *
 * 组件只 dispatch `*Requested`，真实读写由 `activitySaga` 完成；
 * 切片本身保持纯函数，便于测试与后续接入 MCP 推送。
 */
import { createSlice, type PayloadAction } from '@reduxjs/toolkit'
import type { ActivityKind, Memo, Review, Submission, TaskActivity } from '@/domain/activity'
import { emptyActivity } from '@/domain/activity'
import type {
  MemoCreateInput,
  MemoUpdateInput,
  ReviewCreateInput,
  SubmissionCreateInput,
} from '@/shared/activityApi'

/** 单个任务的加载状态。 */
export type ActivityStatus = 'idle' | 'loading' | 'ready' | 'error'

/** 协作记录切片形状。 */
export interface ActivityState {
  byTaskId: Record<string, TaskActivity>
  status: Record<string, ActivityStatus>
  errors: Record<string, string | null>
  /** 进行中的写操作数量，供界面显示保存态。 */
  pendingWrites: number
}

const initialState: ActivityState = {
  byTaskId: {},
  status: {},
  errors: {},
  pendingWrites: 0,
}

/** 取某个任务的记录集合；不存在时先创建空集合。 */
function bucket(state: ActivityState, taskId: string): TaskActivity {
  const current = state.byTaskId[taskId]
  if (current) return current
  const created = emptyActivity()
  state.byTaskId[taskId] = created
  return created
}

/** 标记一次写操作开始。 */
function startWrite(state: ActivityState): void {
  state.pendingWrites += 1
}

/** 标记一次写操作结束。 */
function settleWrite(state: ActivityState): void {
  state.pendingWrites = Math.max(0, state.pendingWrites - 1)
}

export const activitySlice = createSlice({
  name: 'activity',
  initialState,
  reducers: {
    /** 请求加载某任务的协作记录。 */
    loadRequested(state, action: PayloadAction<string>) {
      state.status[action.payload] = 'loading'
      state.errors[action.payload] = null
    },

    /** 加载成功。 */
    loadSucceeded(state, action: PayloadAction<{ taskId: string; activity: TaskActivity }>) {
      const { taskId, activity } = action.payload
      state.byTaskId[taskId] = activity
      state.status[taskId] = 'ready'
      state.errors[taskId] = null
    },

    /** 加载失败。 */
    loadFailed(state, action: PayloadAction<{ taskId: string; message: string }>) {
      state.status[action.payload.taskId] = 'error'
      state.errors[action.payload.taskId] = action.payload.message
    },

    /** 请求新建备忘录。 */
    memoCreateRequested(state, action: PayloadAction<MemoCreateInput>) {
      void action
      startWrite(state)
    },

    /** 请求更新备忘录。 */
    memoUpdateRequested(state, action: PayloadAction<MemoUpdateInput & { taskId: string }>) {
      void action
      startWrite(state)
    },

    /** 请求新增提交记录。 */
    submissionCreateRequested(state, action: PayloadAction<SubmissionCreateInput>) {
      void action
      startWrite(state)
    },

    /** 请求新增评论。 */
    reviewCreateRequested(state, action: PayloadAction<ReviewCreateInput>) {
      void action
      startWrite(state)
    },

    /** 备忘录写入成功。 */
    memoWritten(state, action: PayloadAction<{ taskId: string; memo: Memo }>) {
      const { taskId, memo } = action.payload
      const activity = bucket(state, taskId)
      const index = activity.memos.findIndex((item) => item.id === memo.id)
      if (index >= 0) activity.memos[index] = memo
      else activity.memos.push(memo)
      state.status[taskId] = 'ready'
      settleWrite(state)
    },

    /** 提交写入成功。 */
    submissionWritten(state, action: PayloadAction<{ taskId: string; submission: Submission }>) {
      const { taskId, submission } = action.payload
      bucket(state, taskId).submissions.push(submission)
      state.status[taskId] = 'ready'
      settleWrite(state)
    },

    /** 评论写入成功。 */
    reviewWritten(state, action: PayloadAction<{ taskId: string; review: Review }>) {
      const { taskId, review } = action.payload
      bucket(state, taskId).reviews.push(review)
      state.status[taskId] = 'ready'
      settleWrite(state)
    },

    /** 请求删除一条协作记录。 */
    deleteRequested(
      state,
      action: PayloadAction<{ taskId: string; kind: ActivityKind; id: string }>,
    ) {
      void action
      startWrite(state)
    },

    /** 备忘录 / 提交 / 评论删除成功。 */
    activityDeleted(
      state,
      action: PayloadAction<{ taskId: string; kind: ActivityKind; id: string }>,
    ) {
      const { taskId, kind, id } = action.payload
      const activity = bucket(state, taskId)
      if (kind === 'memo') activity.memos = activity.memos.filter((item) => item.id !== id)
      else if (kind === 'review') activity.reviews = activity.reviews.filter((item) => item.id !== id)
      else activity.submissions = activity.submissions.filter((item) => item.id !== id)
      settleWrite(state)
    },

    /** 写操作失败。 */
    writeFailed(state, action: PayloadAction<{ taskId: string; message: string }>) {
      state.errors[action.payload.taskId] = action.payload.message
      settleWrite(state)
    },

    /** 清除某个任务的错误。 */
    errorCleared(state, action: PayloadAction<string>) {
      state.errors[action.payload] = null
    },
  },
})

export const activityActions = activitySlice.actions
export const activityReducer = activitySlice.reducer
