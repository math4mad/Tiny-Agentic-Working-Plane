import type { McpStatus } from '../src/shared/taskApi'
import { makeId } from './ids'
import { createMcpServer, MCP_TOOLS, PROTOCOL_VERSION, SERVER_NAME, type McpServerHandle } from './mcp'

/**
 * MCP 生命周期：token / 端口 / 开关的持久化，服务器启动与关闭，
 * 以及给其他 Agent 读取的 `mcp.json` 描述文件。
 *
 * 注意：`mcp.json` 含 token，必须留在应用数据目录，不能写进随 Git 走的工作区。
 */

/** 默认本地端口；被占用时服务器会改用随机端口并写回 store。 */
const DEFAULT_PORT = 7317

let handle: McpServerHandle | null = null
let token = ''
let enabled = true
let port = DEFAULT_PORT
let calls = 0
let lastCallAt: string | null = null
let error: string | null = null
let descriptor: string | null = null
let appDataDir = ''

/** 写入应用数据目录的 `mcp.json`，返回文件路径。 */
async function writeDescriptor(): Promise<string | null> {
  if (!handle) return null
  if (appDataDir.length === 0) return null

  const file = `${appDataDir}/mcp.json`
  const health = handle.url.replace(/\/mcp$/, '/health')
  const payload = {
    name: SERVER_NAME,
    transport: 'http',
    url: handle.url,
    health,
    authorization: `Bearer ${token}`,
    token,
    updatedAt: new Date().toISOString(),
    config: {
      mcpServers: {
        [SERVER_NAME]: {
          type: 'http',
          url: handle.url,
          headers: { Authorization: `Bearer ${token}` },
        },
      },
    },
  }
  await tjs.writeFile(file, JSON.stringify(payload, null, 2))
  return file
}

/** 启动 MCP 服务器；已启动时直接返回。 */
export async function startMcp(app: TinyApp): Promise<void> {
  if (handle || !enabled) return
  appDataDir = (await app.paths()).data

  try {
    const info = await app.info()
    const server = createMcpServer({
      port,
      token,
      version: info.version,
      onCall: () => {
        calls += 1
        lastCallAt = new Date().toISOString()
      },
      onLog: (message) => console.error(`working-plane mcp: ${message}`),
    })
    handle = await server.start()
    port = handle.port
    await app.store.set('mcp.port', port)
    descriptor = await writeDescriptor()
    error = null
  } catch (cause) {
    error = cause instanceof Error ? cause.message : String(cause)
    handle = null
    console.error(`working-plane mcp: 启动失败 ${error}`)
  }
}

/** 停止 MCP 服务器（应用退出时调用）。 */
export async function stopMcp(): Promise<void> {
  if (!handle) return
  const current = handle
  handle = null
  descriptor = null
  await current.close()
}

/** 初始化 MCP 设置并启动服务器。 */
export async function initMcp(app: TinyApp): Promise<void> {
  const savedToken = await app.store.get('mcp.token')
  token = typeof savedToken === 'string' && savedToken.length > 0 ? savedToken : makeId()
  if (token !== savedToken) await app.store.set('mcp.token', token)

  const savedPort = Number(await app.store.get('mcp.port'))
  port = Number.isFinite(savedPort) && savedPort > 0 ? savedPort : DEFAULT_PORT

  const savedEnabled = await app.store.get('mcp.enabled')
  enabled = savedEnabled !== false

  if (enabled) await startMcp(app)
}

/** 当前 MCP 状态（供 `mcp:status` 与未来的设置面板使用）。 */
export function mcpStatus(): McpStatus {
  return {
    enabled,
    running: handle !== null,
    port,
    url: handle?.url ?? null,
    token,
    calls,
    lastCallAt,
    error,
    tools: { total: MCP_TOOLS.length },
    descriptor,
    config: handle
      ? {
          mcpServers: {
            [SERVER_NAME]: {
              type: 'http',
              url: handle.url,
              headers: { Authorization: `Bearer ${token}` },
            },
          },
        }
      : null,
  }
}

/** 协议版本，健康检查与状态展示用。 */
export const MCP_PROTOCOL_VERSION = PROTOCOL_VERSION
