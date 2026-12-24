import { initActivity } from './activity'
import { initAgent, shutdownAgent } from './agentService'
import { rebuildContextMap } from './contextMap'
import { initDocs, stopDocs } from './docs'
import { initStorage } from './storage'
import { initMcp, stopMcp } from './mcpService'

/**
 * TinyJS 后端入口。
 *
 * 启动顺序：工作区文件存储 → 协作记录目录 → 上下文地图 → API 文档静态服务 →
 * MCP 服务器 → 常驻 Agent（pi）。页面通过 `api` 处理器读写任务，外部 Agent
 * 通过 MCP，常驻 Agent 同时走 MCP 与 `agent:*` 处理器，共用任务写入队列。
 */
export { api } from './api'

/** 应用启动时由 TinyJS 调用。 */
export async function init(app: TinyApp): Promise<void> {
  await initStorage(app)
  await initActivity(app)
  try {
    await rebuildContextMap()
  } catch (cause) {
    console.error('context-map 重建失败', cause)
  }
  await initDocs()
  await initMcp(app)
  await initAgent(app)
}

/** 退出前释放常驻 Agent 子进程、MCP 端口与 API 文档静态服务。 */
export async function onQuit(): Promise<void> {
  shutdownAgent()
  await Promise.all([stopMcp(), stopDocs()])
}

/** 允许直接退出（无未保存草稿）。 */
export function onBeforeQuit(): boolean {
  return true
}
