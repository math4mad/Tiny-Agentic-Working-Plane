/**
 * 常驻 Agent 的界面状态（Redux）。
 *
 * 保存面板开合、pi 状态快照、对话消息与当前流式运行；后端推送的
 * `AgentRunEvent` 在这里合并进正在等待的助手消息。消息列表会节流写入
 * localStorage，刷新页面后仍能看到历史对话（pi 会话本身在磁盘上恢复上下文）。
 */
import { createSlice, type PayloadAction } from '@reduxjs/toolkit'
import type {
  AgentInfo,
  AgentRunEvent,
  AgentSetInput,
  AgentToolStep,
} from '@/shared/agent'

/** 对话消息的发送方。 */
export type AgentMessageRole = 'user' | 'assistant'

/** 面板里展示的一条消息。 */
export interface AgentMessage {
  id: string
  role: AgentMessageRole
  text: string
  createdAt: string
  tools: AgentToolStep[]
  /** 助手消息是否仍在流式生成。 */
  pending: boolean
  error: string | null
}

/** 等待用户回答的确认门请求。 */
export interface AgentPermissionRequest {
  requestId: string
  title: string
  message: string
  runId: string
}

/** Redux 中 `agent` 切片的形状。 */
export interface AgentState {
  panelOpen: boolean
  info: AgentInfo | null
  infoLoading: boolean
  infoError: string | null
  /** 是否有一次运行正在进行。 */
  sending: boolean
  runId: string | null
  /** 运行中的临时状态文案（来自 status 事件）。 */
  statusText: string | null
  messages: AgentMessage[]
  permission: AgentPermissionRequest | null
  /** 面板底部的一次性提示（确认失败、设置失败等）。 */
  notice: string | null
}

/** 消息持久化键。 */
const MESSAGES_KEY = 'working-plane.agent.messages.v1'

/** 最多保留的历史消息条数。 */
const MAX_STORED_MESSAGES = 60

/** 生成一条本地消息 id。 */
function makeMessageId(): string {
  return `msg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`
}

/** 判断持久化读取的值像不像一条消息。 */
function isStoredMessage(value: unknown): value is AgentMessage {
  if (typeof value !== 'object' || value === null) return false
  const record = value as Record<string, unknown>
  return (
    typeof record.id === 'string' &&
    (record.role === 'user' || record.role === 'assistant') &&
    typeof record.text === 'string' &&
    typeof record.createdAt === 'string'
  )
}

/** 从 localStorage 读取历史消息；异常或格式不符时返回空列表。 */
export function loadAgentMessages(): AgentMessage[] {
  try {
    const raw = localStorage.getItem(MESSAGES_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed.filter(isStoredMessage).slice(-MAX_STORED_MESSAGES).map((message) => ({
      id: message.id,
      role: message.role,
      text: message.text,
      createdAt: message.createdAt,
      tools: Array.isArray(message.tools) ? message.tools : [],
      pending: false,
      error: typeof message.error === 'string' ? message.error : null,
    }))
  } catch {
    return []
  }
}

/** 把消息列表写回 localStorage；未完成的占位消息保存为已完成。 */
export function persistAgentMessages(messages: AgentMessage[]): void {
  try {
    const payload = messages.slice(-MAX_STORED_MESSAGES).map((message) => ({
      ...message,
      pending: false,
    }))
    localStorage.setItem(MESSAGES_KEY, JSON.stringify(payload))
  } catch {
    // 忽略存储异常。
  }
}

/** 清空持久化的对话历史。 */
export function clearStoredAgentMessages(): void {
  try {
    localStorage.removeItem(MESSAGES_KEY)
  } catch {
    // 忽略存储异常。
  }
}

/** 找到最后一条仍在等待回答的助手消息。 */
function lastPendingMessage(state: AgentState): AgentMessage | undefined {
  for (let index = state.messages.length - 1; index >= 0; index -= 1) {
    const message = state.messages[index]
    if (message.role === 'assistant' && message.pending) return message
  }
  return undefined
}

const initialState: AgentState = {
  panelOpen: false,
  info: null,
  infoLoading: false,
  infoError: null,
  sending: false,
  runId: null,
  statusText: null,
  messages: loadAgentMessages(),
  permission: null,
  notice: null,
}

export const agentSlice = createSlice({
  name: 'agent',
  initialState,
  reducers: {
    /** 切换面板显隐。 */
    panelToggled(state) {
      state.panelOpen = !state.panelOpen
      if (state.panelOpen) state.notice = null
    },
    /** 打开面板。 */
    panelOpened(state) {
      state.panelOpen = true
      state.notice = null
    },
    /** 关闭面板。 */
    panelClosed(state) {
      state.panelOpen = false
    },
    /** 请求刷新状态快照。 */
    infoRequested(state, action: PayloadAction<{ silent?: boolean }>) {
      if (!action.payload.silent) state.infoLoading = true
      state.infoError = null
    },
    /** 状态读取成功。 */
    infoSucceeded(state, action: PayloadAction<AgentInfo | null>) {
      state.info = action.payload
      state.infoLoading = false
      state.infoError = null
    },
    /** 状态读取失败。 */
    infoFailed(state, action: PayloadAction<string>) {
      state.infoLoading = false
      state.infoError = action.payload
    },
    /** 发送消息：先插入用户消息与等待回答的助手占位。 */
    sendRequested(state, action: PayloadAction<{ text: string }>) {
      const text = action.payload.text.trim()
      if (!text) return
      const now = new Date().toISOString()
      state.messages.push({
        id: makeMessageId(),
        role: 'user',
        text,
        createdAt: now,
        tools: [],
        pending: false,
        error: null,
      })
      state.messages.push({
        id: makeMessageId(),
        role: 'assistant',
        text: '',
        createdAt: now,
        tools: [],
        pending: true,
        error: null,
      })
      state.sending = true
      state.runId = null
      state.statusText = null
      state.permission = null
      state.notice = null
    },
    /** 后端接受本次运行，记录 runId。 */
    sendAccepted(state, action: PayloadAction<{ runId: string }>) {
      if (!state.sending) return
      state.runId = action.payload.runId
    },
    /** 发送被拒绝或调用失败。 */
    sendFailed(state, action: PayloadAction<{ error: string }>) {
      const pending = lastPendingMessage(state)
      if (pending) {
        pending.pending = false
        pending.error = action.payload.error
      } else {
        state.messages.push({
          id: makeMessageId(),
          role: 'assistant',
          text: '',
          createdAt: new Date().toISOString(),
          tools: [],
          pending: false,
          error: action.payload.error,
        })
      }
      state.sending = false
      state.runId = null
      state.statusText = null
      state.permission = null
    },
    /** 合并后端推送的一条运行事件。 */
    eventReceived(state, action: PayloadAction<AgentRunEvent>) {
      const event = action.payload
      const message = lastPendingMessage(state)
      if (!state.sending && !message) return

      switch (event.kind) {
        case 'delta': {
          if (message) message.text += event.text
          break
        }
        case 'tool': {
          if (message) {
            message.tools.push({
              name: event.name,
              status: event.status,
              summary: event.summary,
            })
          }
          break
        }
        case 'status': {
          state.statusText = event.text
          break
        }
        case 'permission': {
          state.permission = {
            requestId: event.requestId,
            title: event.title,
            message: event.message,
            runId: event.runId,
          }
          break
        }
        case 'done': {
          if (message) {
            message.pending = false
            if (event.text.trim().length > 0) message.text = event.text
            if (event.tools.length > 0) {
              message.tools = event.tools.map((tool) => ({ ...tool }))
            }
          }
          state.sending = false
          state.runId = null
          state.statusText = null
          state.permission = null
          break
        }
        case 'error': {
          if (message) {
            message.pending = false
            message.error = event.message
          }
          state.sending = false
          state.runId = null
          state.statusText = null
          state.permission = null
          break
        }
      }
    },
    /** 回答一次确认请求（先乐观清除卡片）。 */
    respondRequested(
      state,
      action: PayloadAction<{ requestId: string; allow: boolean }>,
    ) {
      if (state.permission?.requestId === action.payload.requestId) {
        state.permission = null
      }
    },
    /** 请求停止当前运行。 */
    stopRequested(state) {
      state.statusText = '正在停止…'
    },
    /** 请求重置会话。 */
    resetRequested(state) {
      state.notice = null
    },
    /** 会话已重置：清空对话与确认卡片。 */
    resetSucceeded(state) {
      state.messages = []
      state.sending = false
      state.runId = null
      state.statusText = null
      state.permission = null
      state.notice = null
      clearStoredAgentMessages()
    },
    /** 请求更新权限档位或模型。 */
    setPrefsRequested(state, _action: PayloadAction<AgentSetInput>) {
      state.notice = null
    },
    /** 偏好已保存，合并最新状态快照。 */
    setPrefsSucceeded(state, action: PayloadAction<AgentInfo>) {
      state.info = action.payload
      state.infoLoading = false
      state.infoError = null
      state.notice = null
    },
    /** 设置面板或面板的一次性提示。 */
    noticeSet(state, action: PayloadAction<string | null>) {
      state.notice = action.payload
    },
  },
})

export const agentActions = agentSlice.actions
export const agentReducer = agentSlice.reducer
