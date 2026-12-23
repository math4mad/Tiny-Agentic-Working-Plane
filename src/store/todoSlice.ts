/**
 * 任务切片（TAWP-1：退回 Redux 管理）。
 *
 * 任务实体只保存在这里，组件通过选择器读取、通过 action 请求写入；
 * 网络副作用统一由 `todoSaga` 处理，切片本身保持纯函数。
 */
import { createSlice, type PayloadAction } from '@reduxjs/toolkit'
import type { Task, TaskDraft, TaskId, TaskPatch } from '@/domain/task'

/** 任务集合的加载状态。 */
export type TodoLoadStatus = 'idle' | 'loading' | 'ready' | 'error'

/** 归一化后的任务实体表。 */
export interface TaskEntities {
  byId: Record<TaskId, Task>
  ids: TaskId[]
  /** 每次实体变化递增，便于调试与后续做增量同步。 */
  revision: number
}

/** 同步状态：由 Saga 维护，界面只读。 */
export interface TodoSyncState {
  status: TodoLoadStatus
  pendingWrites: number
  lastSyncedAt: string | null
  error: string | null
}

/** 任务切片形状。 */
export interface TodoState {
  entities: TaskEntities
  sync: TodoSyncState
}

const initialState: TodoState = {
  entities: { byId: {}, ids: [], revision: 0 },
  sync: { status: 'idle', pendingWrites: 0, lastSyncedAt: null, error: null },
}

/** 写入或替换一条任务；新任务排在列表最前。 */
function upsertTask(entities: TaskEntities, task: Task): void {
  if (!entities.byId[task.id]) entities.ids.unshift(task.id)
  entities.byId[task.id] = task
  entities.revision += 1
}

/** 从实体表中删除任务。 */
function removeTask(entities: TaskEntities, id: TaskId): void {
  if (!entities.byId[id]) return
  delete entities.byId[id]
  entities.ids = entities.ids.filter((current) => current !== id)
  entities.revision += 1
}

/** 一次写操作结束，收敛计数与同步时间。 */
function settleWrite(state: TodoState): void {
  state.sync.pendingWrites = Math.max(0, state.sync.pendingWrites - 1)
  state.sync.lastSyncedAt = new Date().toISOString()
}

/** 生成请求 id，用于把 Saga 的成功/失败结果对应回请求。 */
function createRequestId(): string {
  return crypto.randomUUID()
}

export const todoSlice = createSlice({
  name: 'todo',
  initialState,
  reducers: {
    /** 请求加载任务集合。 */
    loadRequested(state) {
      state.sync.status = 'loading'
      state.sync.error = null
    },

    /** 加载成功：整体替换实体表。 */
    loadSucceeded(state, action: PayloadAction<Task[]>) {
      const tasks = action.payload
      state.entities.byId = Object.fromEntries(tasks.map((task) => [task.id, task]))
      state.entities.ids = tasks.map((task) => task.id)
      state.entities.revision += 1
      state.sync.status = 'ready'
      state.sync.lastSyncedAt = new Date().toISOString()
      state.sync.error = null
    },

    /** 加载失败：保留旧数据，暴露错误。 */
    loadFailed(state, action: PayloadAction<string>) {
      state.sync.status = 'error'
      state.sync.error = action.payload
    },

    /** 创建任务请求。 */
    createRequested: {
      reducer(state, action: PayloadAction<{ requestId: string; draft: TaskDraft }>) {
        void action
        state.sync.pendingWrites += 1
        state.sync.error = null
      },
      prepare(draft: TaskDraft) {
        return { payload: { requestId: createRequestId(), draft } }
      },
    },

    /** 局部更新请求。 */
    updateRequested: {
      reducer(state, action: PayloadAction<{ requestId: string; id: TaskId; patch: TaskPatch }>) {
        void action
        state.sync.pendingWrites += 1
        state.sync.error = null
      },
      prepare(input: { id: TaskId; patch: TaskPatch }) {
        return { payload: { requestId: createRequestId(), ...input } }
      },
    },

    /** 删除请求。 */
    deleteRequested: {
      reducer(state, action: PayloadAction<{ requestId: string; id: TaskId }>) {
        void action
        state.sync.pendingWrites += 1
        state.sync.error = null
      },
      prepare(id: TaskId) {
        return { payload: { requestId: createRequestId(), id } }
      },
    },

    /** 创建或更新成功。 */
    writeSucceeded(state, action: PayloadAction<{ requestId: string; task: Task }>) {
      upsertTask(state.entities, action.payload.task)
      settleWrite(state)
      state.sync.error = null
    },

    /** 删除成功。 */
    deleteSucceeded(state, action: PayloadAction<{ requestId: string; id: TaskId }>) {
      removeTask(state.entities, action.payload.id)
      settleWrite(state)
      state.sync.error = null
    },

    /** 写操作失败。 */
    writeFailed(state, action: PayloadAction<{ requestId: string; message: string }>) {
      state.sync.pendingWrites = Math.max(0, state.sync.pendingWrites - 1)
      state.sync.error = action.payload.message
    },

    /** 手动清除错误提示。 */
    errorCleared(state) {
      state.sync.error = null
    },
  },
})

export const todoActions = todoSlice.actions
export const todoReducer = todoSlice.reducer

/** 切片可处理的全部动作（由 createSlice 生成）。 */
export type TodoAction = ReturnType<(typeof todoActions)[keyof typeof todoActions]>
