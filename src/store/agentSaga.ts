/**
 * 常驻 Agent 的副作用层（redux-saga）。
 *
 * 组件只 dispatch 请求 action；这里负责调用 `src/api/agent.ts`、把结果回写
 * 切片。后端推送的流式事件由 `useAgentRuntime` 订阅后直接 dispatch
 * `agentActions.eventReceived`，不经过 saga。
 */
import { all, call, put, takeEvery, takeLatest } from 'redux-saga/effects'
import * as api from '@/api/agent'
import type { AgentInfo, AgentSendResult } from '@/shared/agent'
import { agentActions } from './agentSlice'

/** 把未知异常转换成可展示的中文消息。 */
function errorMessage(cause: unknown): string {
  return cause instanceof Error ? cause.message : '操作失败，请稍后重试'
}

/** 加载常驻 Agent 状态快照。 */
function* loadInfo(action: ReturnType<typeof agentActions.infoRequested>) {
  try {
    const info = (yield call(api.fetchAgentInfo)) as AgentInfo | null
    if (info === null) {
      yield put(agentActions.infoFailed('常驻 Agent 仅在 TinyJS 桌面端可用'))
      return
    }
    yield put(agentActions.infoSucceeded(info))
  } catch (cause) {
    if (!action.payload.silent) {
      yield put(agentActions.infoFailed(errorMessage(cause)))
    }
  }
}

/** 发送一条消息；真实回答由 `agent:event` 推送。 */
function* sendMessage(action: ReturnType<typeof agentActions.sendRequested>) {
  try {
    const result = (yield call(api.sendAgentMessage, action.payload.text)) as AgentSendResult
    if (result.ok && result.runId) {
      yield put(agentActions.sendAccepted({ runId: result.runId }))
      return
    }
    yield put(agentActions.sendFailed({ error: result.error ?? '发送失败' }))
  } catch (cause) {
    yield put(agentActions.sendFailed({ error: errorMessage(cause) }))
  }
}

/** 回答一次工具确认请求。 */
function* respondPermission(action: ReturnType<typeof agentActions.respondRequested>) {
  try {
    const ok = (yield call(
      api.respondAgentPermission,
      action.payload.requestId,
      action.payload.allow,
    )) as boolean
    if (!ok) yield put(agentActions.noticeSet('确认请求已失效，请重新发送消息'))
  } catch (cause) {
    yield put(agentActions.noticeSet(errorMessage(cause)))
  }
}

/** 刷新状态快照（静默，不显示加载态）。 */
function* refreshInfoSilently() {
  try {
    const info = (yield call(api.fetchAgentInfo)) as AgentInfo | null
    if (info !== null) yield put(agentActions.infoSucceeded(info))
  } catch {
    // 静默刷新失败不打断当前面板。
  }
}

/** 停止当前运行。 */
function* stopRun() {
  try {
    yield call(api.stopResidentAgent)
    yield* refreshInfoSilently()
  } catch (cause) {
    yield put(agentActions.noticeSet(errorMessage(cause)))
  }
}

/** 重置会话：清空面板消息并刷新状态。 */
function* resetRun() {
  try {
    const ok = (yield call(api.resetResidentAgent)) as boolean
    if (!ok) {
      yield put(agentActions.noticeSet('重置会话失败'))
      return
    }
    yield put(agentActions.resetSucceeded())
    yield* refreshInfoSilently()
  } catch (cause) {
    yield put(agentActions.noticeSet(errorMessage(cause)))
  }
}

/** 更新权限档位或模型。 */
function* setPrefs(action: ReturnType<typeof agentActions.setPrefsRequested>) {
  try {
    const info = (yield call(api.setResidentAgentPrefs, action.payload)) as AgentInfo | null
    if (info === null) {
      yield put(agentActions.noticeSet('常驻 Agent 仅在 TinyJS 桌面端可用'))
      return
    }
    yield put(agentActions.setPrefsSucceeded(info))
  } catch (cause) {
    yield put(agentActions.noticeSet(errorMessage(cause)))
  }
}

/** 常驻 Agent 根 Saga。 */
export function* agentSaga() {
  yield all([
    takeLatest(agentActions.infoRequested.type, loadInfo),
    takeEvery(agentActions.sendRequested.type, sendMessage),
    takeEvery(agentActions.respondRequested.type, respondPermission),
    takeEvery(agentActions.stopRequested.type, stopRun),
    takeEvery(agentActions.resetRequested.type, resetRun),
    takeEvery(agentActions.setPrefsRequested.type, setPrefs),
  ])
}
