/**
 * 常驻 Agent 的运行时副作用：订阅后端事件流、首次拉取状态、节流保存对话历史。
 *
 * 在 `RootLayout` 挂载一次，保证面板关闭时也能接收停止 / 完成事件。
 */
import { useEffect } from 'react'
import { onAgentEvent } from '@/api/agent'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { agentActions, persistAgentMessages } from '@/store/agentSlice'

/** 挂载常驻 Agent 的事件订阅与历史持久化。 */
export function useAgentRuntime(): void {
  const dispatch = useAppDispatch()
  const messages = useAppSelector((state) => state.agent.messages)

  useEffect(() => {
    const dispose = onAgentEvent((event) => {
      dispatch(agentActions.eventReceived(event))
    })
    dispatch(agentActions.infoRequested({ silent: true }))
    return dispose
  }, [dispatch])

  // 流式回答每来一个 delta 都会变，400ms 节流后再落 localStorage。
  useEffect(() => {
    const timer = window.setTimeout(() => {
      persistAgentMessages(messages)
    }, 400)
    return () => window.clearTimeout(timer)
  }, [messages])
}
