/**
 * 常驻 Agent 的运行时 pi agent dir。
 *
 * 参照 Tiny-Todo 的做法：保留用户 `~/.pi/agent` 里的认证、模型设置与扩展
 * （逐个符号链接），但 `mcp.json` 由应用生成——内部 `working-plane` MCP
 * 入口的 bearer token 写成 `${WORKING_PLANE_MCP_TOKEN}` 占位符，真正的
 * token 只通过子进程环境变量注入，不落盘、不进日志。
 */

/** 注入给 pi 子进程的 token 环境变量名。 */
export const PI_INTERNAL_TOKEN_ENV = 'WORKING_PLANE_MCP_TOKEN'

/** 内部 MCP 服务在 pi `mcp.json` 里的名字。 */
export const PI_INTERNAL_SERVER_NAME = 'working-plane'

/** 任意 JSON 对象。 */
type AnyRecord = Record<string, unknown>

/** 判断值是否为普通对象。 */
function isRecord(value: unknown): value is AnyRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** 去掉 JSONC 的 `//` 与 `/* *\/` 注释（字符串内部保持原样）。 */
function stripJsonComments(text: string): string {
  let out = ''
  let inString = false
  let escaped = false
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]
    const next = text[index + 1]
    if (inString) {
      out += char
      if (escaped) escaped = false
      else if (char === '\\') escaped = true
      else if (char === '"') inString = false
      continue
    }
    if (char === '"') {
      inString = true
      out += char
      continue
    }
    if (char === '/' && next === '/') {
      while (index + 1 < text.length && text[index + 1] !== '\n') index += 1
      continue
    }
    if (char === '/' && next === '*') {
      index += 2
      while (index < text.length && !(text[index] === '*' && text[index + 1] === '/')) {
        index += 1
      }
      index += 1
      continue
    }
    out += char
  }
  return out
}

/** 解析用户的 mcp.json；兼容 JSONC 与尾随逗号，失败时返回空对象。 */
function parseJsonConfig(text: string | null): AnyRecord {
  if (!text || !text.trim()) return {}
  try {
    const parsed = JSON.parse(text) as unknown
    return isRecord(parsed) ? parsed : {}
  } catch {
    // 用户的 mcp.json 允许注释（JSONC）。
  }
  try {
    const cleaned = stripJsonComments(text).replace(/,\s*([}\]])/g, '$1')
    const parsed = JSON.parse(cleaned) as unknown
    return isRecord(parsed) ? parsed : {}
  } catch {
    return {}
  }
}

/**
 * 把内部 MCP 入口合并进用户的 pi mcp.json 文本（纯函数）。
 *
 * 函数不接收 token 参数，因此不可能把字面量密钥写进磁盘配置。
 */
export function buildPiInternalMcpConfig(
  sourceText: string | null,
  url: string,
  envName = PI_INTERNAL_TOKEN_ENV,
): string {
  const base = parseJsonConfig(sourceText)
  const existing = isRecord(base.mcpServers) ? base.mcpServers : {}
  const servers: AnyRecord = { ...existing }
  servers[PI_INTERNAL_SERVER_NAME] = {
    type: 'http',
    url,
    headers: { Authorization: `Bearer \${${envName}}` },
    description: 'Working Plane local workspace MCP (resident agent)',
  }
  const next: AnyRecord = { ...base, mcpServers: servers }
  return `${JSON.stringify(next, null, 2)}\n`
}

/** `preparePiInternalAgentDir` 的入参。 */
export interface PiInternalAgentDirInput {
  /** 用户主目录；默认从 `${home}/.pi/agent` 读取用户配置。 */
  home: string
  /** 本次运行重新创建的运行时目录（不含字面量 token）。 */
  baseDir: string
  /** 正在运行的 MCP 入口地址，例如 `http://127.0.0.1:7317/mcp`。 */
  url: string
  /** token 环境变量名；默认 `WORKING_PLANE_MCP_TOKEN`。 */
  envName?: string
  /** 测试用覆盖：指定用户的真实 pi agent 目录。 */
  sourceAgentDir?: string
}

/** 生成结果：传给 pi 的 `--agent-dir` 与需要注入的环境变量名。 */
export interface PiInternalAgentDirResult {
  agentDir: string
  envName: string
}

/** 展开 `~` 开头的路径。 */
function expandHome(target: string, home: string): string {
  if (target === '~') return home
  if (target.startsWith('~/')) return `${home}/${target.slice(2)}`
  return target
}

/**
 * 构建一份新的 `--agent-dir`：符号链接用户真实 agent 目录下的条目
 * （除 mcp.json 外），写入带 `${ENV}` 占位符的合并 mcp.json。
 */
export async function preparePiInternalAgentDir(
  input: PiInternalAgentDirInput,
): Promise<PiInternalAgentDirResult | null> {
  const provider = (globalThis as { tjs?: typeof tjs }).tjs
  if (!provider) return null
  const envName = input.envName ?? PI_INTERNAL_TOKEN_ENV
  const sourceDir = expandHome(input.sourceAgentDir ?? `${input.home}/.pi/agent`, input.home)
  try {
    try {
      await provider.remove(input.baseDir)
    } catch {
      // 首次运行或目录本就不存在。
    }
    await provider.makeDir(input.baseDir, { recursive: true })

    /** 用户 agent 目录下的条目。 */
    const entries: { name: string; isDirectory?: boolean; isFile?: boolean }[] = []
    try {
      for await (const entry of await provider.readDir(sourceDir)) {
        entries.push({
          name: entry.name,
          isDirectory: entry.isDirectory,
          isFile: entry.isFile,
        })
      }
    } catch {
      // 用户还没有 agent 目录：仍然生成可用的内部 mcp.json。
    }

    for (const entry of entries) {
      if (
        !entry.name ||
        entry.name === 'mcp.json' ||
        entry.name === 'mcp.log' ||
        entry.name === 'mcp.log.1'
      ) {
        continue
      }
      const source = `${sourceDir}/${entry.name}`
      const dest = `${input.baseDir}/${entry.name}`
      try {
        await provider.symlink(source, dest, {
          type: entry.isDirectory ? 'directory' : 'file',
        })
      } catch {
        // 单个可选条目失败不影响 pi 启动。
      }
    }

    let sourceText: string | null = null
    try {
      const bytes = await provider.readFile(`${sourceDir}/mcp.json`)
      sourceText = new TextDecoder().decode(bytes)
    } catch {
      sourceText = null
    }
    const config = buildPiInternalMcpConfig(sourceText, input.url, envName)
    await provider.writeFile(`${input.baseDir}/mcp.json`, config, { mode: 0o600 })
    return { agentDir: input.baseDir, envName }
  } catch {
    return null
  }
}
