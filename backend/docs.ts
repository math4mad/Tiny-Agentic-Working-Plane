/**
 * API 文档静态站点服务。
 *
 * TypeDoc 生成物位于 `<workspace root>/docs/api/`（也兼容 `<workspace root>/docs/`）。
 * 这里在回环地址启动一个轻量 HTTP 服务器，把该目录作为只读静态站点提供给页面 iframe
 * 与设置里的文档入口；路径经过解码与目录穿越校验，只允许读取文档目录内文件。
 */
import type { DocsInfo } from '../src/shared/docsApi'
import { storagePaths } from './storage'

/** 默认本地端口；被占用时自动改用随机端口。 */
const DEFAULT_PORT = 7318

/** 候选静态文档目录（相对工作区根目录，按优先级排列）。 */
const DOCS_DIRS = ['docs/api', 'docs'] as const

/** 常见静态资源 MIME 类型。 */
const MIME_TYPES: Record<string, string> = {
  html: 'text/html; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  mjs: 'text/javascript; charset=utf-8',
  css: 'text/css; charset=utf-8',
  json: 'application/json; charset=utf-8',
  map: 'application/json; charset=utf-8',
  svg: 'image/svg+xml',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  ico: 'image/x-icon',
  webp: 'image/webp',
  woff: 'font/woff',
  woff2: 'font/woff2',
  ttf: 'font/ttf',
  txt: 'text/plain; charset=utf-8',
}

let server: TjsServer | null = null
let port: number | null = null
let startError: string | null = null

/** 命中的静态文档目录信息。 */
interface ResolvedDocs {
  dir: string
  updatedAt: string | null
}

/** 读取文件信息；不存在或失败时返回 null。 */
async function statPath(path: string): Promise<{ size: number; isDirectory: boolean; isFile?: boolean; mtim?: Date } | null> {
  try {
    return await tjs.stat(path)
  } catch {
    return null
  }
}

/** 找到第一个包含 index.html 的文档目录。 */
async function resolveDocs(): Promise<ResolvedDocs | null> {
  const root = storagePaths().rootDir
  if (root.length === 0) return null
  for (const relative of DOCS_DIRS) {
    const dir = `${root}/${relative}`
    const stat = await statPath(`${dir}/index.html`)
    if (stat !== null && stat.isDirectory !== true) {
      return {
        dir,
        updatedAt: stat.mtim instanceof Date ? stat.mtim.toISOString() : null,
      }
    }
  }
  return null
}

/** 未找到文档时展示给界面的预期目录。 */
function expectedDocsDir(): string {
  const root = storagePaths().rootDir
  return root.length === 0 ? 'docs/api' : `${root}/docs/api`
}

/** 根据扩展名推断 Content-Type。 */
function contentType(path: string): string {
  const dot = path.lastIndexOf('.')
  if (dot < 0) return 'application/octet-stream'
  return MIME_TYPES[path.slice(dot + 1).toLowerCase()] ?? 'application/octet-stream'
}

/** 纯文本错误响应。 */
function textResponse(status: number, body: string, extra?: Record<string, string>): Response {
  return new Response(body, {
    status,
    headers: {
      'content-type': 'text/plain; charset=utf-8',
      'cache-control': 'no-cache',
      'x-content-type-options': 'nosniff',
      ...extra,
    },
  })
}

/**
 * 解码并校验 URL 路径；拒绝空段、`.` / `..`、斜杠 / 反斜杠与 NUL 注入。
 * 非法路径返回 null。
 */
function parseSegments(pathname: string): string[] | null {
  if (!pathname.startsWith('/')) return null
  const segments: string[] = []
  for (const raw of pathname.split('/')) {
    if (raw.length === 0) continue
    let decoded: string
    try {
      decoded = decodeURIComponent(raw)
    } catch {
      return null
    }
    if (
      decoded.length === 0 ||
      decoded === '.' ||
      decoded === '..' ||
      decoded.includes('/') ||
      decoded.includes('\\') ||
      decoded.includes('\0')
    ) {
      return null
    }
    segments.push(decoded)
  }
  return segments
}

/** 处理静态文件请求（GET / HEAD）。 */
async function handleDocsRequest(request: Request): Promise<Response> {
  const method = request.method.toUpperCase()
  if (method !== 'GET' && method !== 'HEAD') {
    return textResponse(405, 'Method Not Allowed', { allow: 'GET, HEAD' })
  }

  const docs = await resolveDocs()
  if (docs === null) {
    return textResponse(404, 'API docs not found. Run `pnpm run docs` to generate docs/api.')
  }

  const url = new URL(request.url)
  const segments = parseSegments(url.pathname)
  if (segments === null) return textResponse(400, 'Bad Request')
  if (segments.length === 0) segments.push('index.html')

  let path = `${docs.dir}/${segments.join('/')}`
  let stat = await statPath(path)
  if (stat?.isDirectory === true) {
    segments.push('index.html')
    path = `${docs.dir}/${segments.join('/')}`
    stat = await statPath(path)
  }
  if (stat === null || stat.isDirectory === true) return textResponse(404, 'Not Found')

  let bytes: Uint8Array
  try {
    bytes = await tjs.readFile(path)
  } catch {
    return textResponse(404, 'Not Found')
  }

  const headers = new Headers({
    'content-type': contentType(path),
    'content-length': String(bytes.byteLength),
    'cache-control': 'no-cache',
    'x-content-type-options': 'nosniff',
  })
  const body = method === 'HEAD' ? null : new Uint8Array(bytes).buffer
  return new Response(body, { status: 200, headers })
}

/** 启动 API 文档静态服务器；已启动时直接返回。 */
export async function initDocs(): Promise<void> {
  if (server !== null) return
  const start = (candidate: number): TjsServer =>
    tjs.serve({ fetch: handleDocsRequest, port: candidate, listenIp: '127.0.0.1' })
  try {
    let instance: TjsServer
    try {
      instance = start(DEFAULT_PORT)
    } catch {
      instance = start(0)
    }
    server = instance
    port = instance.port
    startError = null
  } catch (cause) {
    server = null
    port = null
    startError = cause instanceof Error ? cause.message : String(cause)
    console.error(`working-plane docs: 启动失败 ${startError}`)
  }
}

/** 停止 API 文档静态服务器（应用退出时调用）。 */
export async function stopDocs(): Promise<void> {
  if (server === null) return
  const current = server
  server = null
  port = null
  await current.close()
}

/** 读取文档服务与静态页面状态（供 `docs:info` 与设置 / Project 页签使用）。 */
export async function docsInfo(): Promise<DocsInfo> {
  const docs = await resolveDocs()
  const serving = server !== null && port !== null
  const available = serving && docs !== null
  return {
    available,
    url: available && port !== null ? `http://127.0.0.1:${port}/` : null,
    dir: docs?.dir ?? expectedDocsDir(),
    updatedAt: docs?.updatedAt ?? null,
    port,
    serving,
    error: startError,
  }
}
