#!/usr/bin/env node
/**
 * 后端 smoke 测试。
 *
 * 用 esbuild 打包 `backend/main.ts`，在 Node 中注入最小 `tjs` 桩与假 app，
 * 然后验证：api 处理器、文件存储、MCP 初始化/工具调用/鉴权、mcp.json 描述文件。
 *
 *   pnpm smoke:backend
 */
import { build } from 'esbuild'
import { execFileSync, spawn as spawnProcess } from 'node:child_process'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import fsp from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { Readable, Writable } from 'node:stream'
import { pathToFileURL } from 'node:url'

const root = mkdtempSync(path.join(tmpdir(), 'working-plane-backend-smoke-'))
const state = path.join(root, 'state')
const outfile = path.join(root, 'backend.mjs')
for (const dir of ['data', 'home', 'cache']) mkdirSync(path.join(state, dir), { recursive: true })

// —— 常驻 Agent 用的假 pi CLI：支持 --version 与 JSONL RPC 记录 ——
const fakePiDir = path.join(state, 'home', '.local', 'bin')
const fakePiPath = path.join(fakePiDir, 'pi')
const fakeRecordPath = path.join(state, 'fake-pi-record.json')
mkdirSync(fakePiDir, { recursive: true })
writeFileSync(
  fakePiPath,
  `#!/usr/bin/env node
const fs = require('node:fs')
const path = require('node:path')
const args = process.argv.slice(2)
if (args.includes('--version')) {
  process.stdout.write('pi 1.11.0\\n')
  process.exit(0)
}
const recordPath = process.env.FAKE_PI_RECORD
const sessionDirIndex = args.indexOf('--session-dir')
const sessionDir = sessionDirIndex >= 0 ? args[sessionDirIndex + 1] : '/tmp'
const sessionFile = path.join(sessionDir, 'fake-session-1.jsonl')
if (recordPath) {
  fs.writeFileSync(recordPath, JSON.stringify({
    argv: args,
    hasToken: Boolean(process.env.WORKING_PLANE_MCP_TOKEN),
    tokenLength: (process.env.WORKING_PLANE_MCP_TOKEN || '').length,
  }))
}
const send = (record) => process.stdout.write(JSON.stringify(record) + '\\n')
function handle(record) {
  if (record.type === 'get_state') {
    send({ type: 'response', id: record.id, command: 'get_state', success: true, data: { sessionId: 'fake-session-1', sessionFile } })
    return
  }
  if (record.type === 'get_session_stats') {
    send({ type: 'response', id: record.id, command: 'get_session_stats', success: true, data: { sessionId: 'fake-session-1', sessionFile } })
    return
  }
  if (record.type === 'prompt') {
    const text = String(record.message || '')
    if (text.includes('need confirm')) {
      send({ type: 'tool_execution_start', toolName: 'bash', toolCallId: 'call12345678' })
      send({ type: 'extension_ui_request', id: 'perm-1', method: 'confirm', title: 'Working Plane：允许 bash？', message: 'echo hello' })
      return
    }
    if (text.includes('slow')) {
      send({ type: 'message_update', assistantMessageEvent: { type: 'text_delta', delta: '思考中' } })
      return
    }
    if (text.includes('read only')) {
      send({ type: 'message_update', assistantMessageEvent: { type: 'text_delta', delta: '只读模式' } })
      send({ type: 'agent_settled' })
      return
    }
    send({ type: 'message_update', assistantMessageEvent: { type: 'text_delta', delta: '你好，' } })
    send({ type: 'message_update', assistantMessageEvent: { type: 'text_delta', delta: '我是 pi' } })
    send({ type: 'tool_execution_start', toolName: 'list_tasks', toolCallId: 'callabcdef12' })
    send({ type: 'tool_execution_end', toolName: 'list_tasks', toolCallId: 'callabcdef12', isError: false })
    send({ type: 'agent_settled' })
    return
  }
  if (record.type === 'extension_ui_response') {
    send({ type: 'tool_execution_end', toolName: 'bash', toolCallId: 'call12345678', isError: !record.confirmed })
    send({ type: 'message_update', assistantMessageEvent: { type: 'text_delta', delta: record.confirmed ? '已允许' : '已拒绝' } })
    send({ type: 'agent_settled' })
  }
}
let buffer = ''
process.stdin.setEncoding('utf8')
process.stdin.on('data', (chunk) => {
  buffer += chunk
  let idx
  while ((idx = buffer.indexOf('\\n')) >= 0) {
    const line = buffer.slice(0, idx).trim()
    buffer = buffer.slice(idx + 1)
    if (!line) continue
    try {
      handle(JSON.parse(line))
    } catch (error) {
      send({ type: 'error', message: String(error) })
    }
  }
})
`,
)
chmodSync(fakePiPath, 0o755)

// 用户已有的 pi agent 目录：凭证、JSONC 注释的 mcp.json 与一个设置文件。
const userAgentDir = path.join(state, 'home', '.pi', 'agent')
mkdirSync(userAgentDir, { recursive: true })
writeFileSync(path.join(userAgentDir, 'auth.json'), '{"token":"fake"}')
writeFileSync(path.join(userAgentDir, 'settings.json'), '{"theme":"dark"}')
writeFileSync(
  path.join(userAgentDir, 'mcp.json'),
  '{\n  // user comment\n  "mcpServers": { "user": { "type": "http", "url": "http://example.com/mcp" } }\n}\n',
)

await build({
  entryPoints: [path.join(import.meta.dirname, '..', 'backend', 'main.ts')],
  bundle: true,
  platform: 'neutral',
  format: 'esm',
  // fp-ts 的子路径包只提供 main/module 字段，neutral 平台需显式声明解析顺序。
  mainFields: ['module', 'main'],
  outfile,
  logLevel: 'warning',
})

// 同时打包纯领域模块，用于前端摘要 / Pending 归一化 / 页签纯函数断言。
const domainOutfile = path.join(root, 'domain.mjs')
await build({
  stdin: {
    contents: [
      "export { summarizeProject } from './src/domain/workspace'",
      "export { makeTask, applyTaskPatch } from './src/domain/task'",
      "export { validateTaskDraft } from './src/domain/validation'",
      "export { normalizeProjectTabs, moveProjectTab, reorderProjectTabs } from './src/domain/projectTabs'",
    ].join('\n'),
    resolveDir: path.join(import.meta.dirname, '..'),
  },
  bundle: true,
  platform: 'neutral',
  format: 'esm',
  mainFields: ['module', 'main'],
  outfile: domainOutfile,
  logLevel: 'warning',
})

/** 捕获 tjs.serve 注册的 fetch 处理器，让 smoke 能直接发请求。 */
let serverFetch = null
/** 按启动顺序记录所有本地服务（docs → mcp），供各自测试调用。 */
const servedFetches = []
/** 捕获 app.push 推送的事件（常驻 Agent 的 `agent:event`）。 */
const pushed = []
globalThis.tjs = {
  env: {
    HOME: path.join(state, 'home'),
    PATH: process.env.PATH ?? '',
    FAKE_PI_RECORD: fakeRecordPath,
  },
  async stat(target) {
    const info = await fsp.stat(target)
    return { size: info.size, isDirectory: info.isDirectory(), mtim: info.mtime }
  },
  makeDir: (target) => fsp.mkdir(target, { recursive: true }),
  async readFile(target) {
    return new Uint8Array(await fsp.readFile(target))
  },
  writeFile: (target, data, options) =>
    options?.mode !== undefined
      ? fsp.writeFile(target, data, { mode: options.mode })
      : fsp.writeFile(target, data),
  rename: (from, to) => fsp.rename(from, to),
  remove: (target) => fsp.rm(target, { recursive: true, force: true }),
  symlink: (target, dest) => fsp.symlink(target, dest),
  async readDir(target) {
    const entries = await fsp.readdir(target, { withFileTypes: true })
    return {
      async *[Symbol.asyncIterator]() {
        for (const entry of entries) {
          yield {
            name: entry.name,
            isFile: entry.isFile(),
            isDirectory: entry.isDirectory(),
          }
        }
      },
      async close() {},
    }
  },
  spawn(args, options = {}) {
    const [command, ...rest] = Array.isArray(args) ? args : [args]
    const stdioMode = (mode) => (mode === 'pipe' ? 'pipe' : mode === 'inherit' ? 'inherit' : 'ignore')
    const child = spawnProcess(command, rest, {
      cwd: options.cwd,
      env: { ...process.env, ...(options.env ?? {}) },
      stdio: [
        stdioMode(options.stdin ?? 'ignore'),
        stdioMode(options.stdout ?? 'pipe'),
        stdioMode(options.stderr ?? 'pipe'),
      ],
    })
    const wrapReadable = (stream) => {
      if (!stream) return null
      let web = null
      return {
        getReader() {
          if (!web) web = Readable.toWeb(stream)
          return web.getReader()
        },
        text: () =>
          new Promise((resolve, reject) => {
            let data = ''
            stream.setEncoding('utf8')
            stream.on('data', (chunk) => {
              data += chunk
            })
            stream.on('end', () => resolve(data))
            stream.on('error', reject)
          }),
      }
    }
    return {
      pid: child.pid ?? 0,
      stdin: child.stdin ? Writable.toWeb(child.stdin) : null,
      stdout: wrapReadable(child.stdout),
      stderr: wrapReadable(child.stderr),
      wait: () =>
        new Promise((resolve) => {
          if (child.exitCode !== null) {
            resolve({ exit_status: child.exitCode })
            return
          }
          child.on('close', (code) => resolve({ exit_status: code ?? 0 }))
        }),
      kill: (signal) => child.kill(signal),
    }
  },
  serve({ fetch, port }) {
    serverFetch = fetch
    servedFetches.push(fetch)
    return { port: port || 45999, close: async () => {} }
  },
}

const store = new Map()
const app = {
  store: {
    get: async (key) => store.get(key),
    set: async (key, value) => void store.set(key, value),
  },
  paths: async () => ({
    data: path.join(state, 'data'),
    home: path.join(state, 'home'),
    cache: path.join(state, 'cache'),
  }),
  info: async () => ({ version: '0.0.0-smoke' }),
  push: (channel, payload) => {
    pushed.push({ channel, payload })
  },
}

let failed = 0
const check = (label, ok, extra) => {
  if (!ok) failed += 1
  const suffix = extra === undefined ? '' : ` — ${JSON.stringify(extra)}`
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${suffix}`)
}

const backend = await import(pathToFileURL(outfile).href)
const domain = await import(pathToFileURL(domainOutfile).href)

// —— 纯领域断言：摘要口径、Pending 日期归一化、页签纯函数 ——
{
  const now = new Date()
  const pendingOpen = domain.makeTask('p1', { title: 'pending open', bucket: 'pending' }, now)
  const pendingDoing = {
    ...domain.makeTask('p2', { title: 'pending doing', bucket: 'pending' }, now),
    status: 'in_progress',
  }
  const summary = domain.summarizeProject([pendingOpen, pendingDoing], now)
  check(
    '摘要不把 pending + in_progress 重复计入进行中',
    summary.pending === 2 && summary.inProgress === 0 && summary.todo === 0,
    summary,
  )

  const dated = domain.makeTask(
    'd1',
    { title: 'dated', bucket: 'inbox', dueDate: '2026-12-25' },
    now,
  )
  const moved = domain.applyTaskPatch(dated, { bucket: 'pending' }, now)
  check(
    'applyTaskPatch 移入 pending 强制清空 dueDate',
    moved.bucket === 'pending' && moved.dueDate === null,
  )
  const createdPending = domain.makeTask(
    'd2',
    { title: 'pending dated', bucket: 'pending', dueDate: '2026-12-31' },
    now,
  )
  check('makeTask 创建 pending 强制清空 dueDate', createdPending.dueDate === null)
  const validated = domain.validateTaskDraft({
    title: 'pending dated',
    bucket: 'pending',
    dueDate: '2026-12-31',
  })
  check(
    'validateTaskDraft 归一化 pending 的 dueDate 为 null',
    validated._tag === 'Right' && validated.right.dueDate === null,
  )

  check(
    'normalizeProjectTabs 清洗重复 / 非法项',
    JSON.stringify(domain.normalizeProjectTabs(['board', 'board', 'nope', 'overview'])) ===
      '["board","overview"]' &&
      domain.normalizeProjectTabs([]) === null &&
      domain.normalizeProjectTabs('bad') === null,
  )
  check(
    'moveProjectTab / reorderProjectTabs 重排正确',
    JSON.stringify(domain.moveProjectTab(['overview', 'board', 'list'], 'list', -1)) ===
      '["overview","list","board"]' &&
      JSON.stringify(domain.reorderProjectTabs(['overview', 'board', 'list'], 'list', 'overview')) ===
        '["list","overview","board"]',
  )
}

check('main.ts 导出 api 与生命周期钩子', ['api', 'init', 'onQuit', 'onBeforeQuit'].every((key) => key in backend))
check(
  'api 暴露任务与 MCP 状态处理器',
  ['tasks:list', 'tasks:create', 'tasks:update', 'tasks:delete', 'mcp:status'].every(
    (name) => typeof backend.api[name] === 'function',
  ),
)

await backend.init(app)

// —— 工作区：数据随 Git 仓库走 ——
const workspaceRoot = path.join(state, 'home', 'AgenticWorkingPlane')
const workspaceData = path.join(workspaceRoot, '.agentworkingplane')

check('.agentworkingplane 目录已创建', existsSync(workspaceData))
check('仓库身份文件 workspace.json', existsSync(path.join(workspaceData, 'workspace.json')))

const rootConfig = JSON.parse(readFileSync(path.join(state, 'data', 'workspace.json'), 'utf8'))
check('应用数据目录只保存根目录指针', rootConfig.root === workspaceRoot)

const workspace = await backend.api['workspace:info']({}, app)
const meta = JSON.parse(readFileSync(path.join(workspaceData, 'workspace.json'), 'utf8'))
check(
  'workspace:info 返回根目录、数据目录与 workspaceId',
  workspace.rootDir === workspaceRoot &&
    workspace.dataDir === workspaceData &&
    typeof workspace.workspaceId === 'string' &&
    workspace.workspaceId.length > 0,
)
check('workspace:info 的 id 与仓库身份一致', workspace.workspaceId === meta.workspaceId)

check(
  'api 暴露工作区与研究报告处理器',
  ['workspace:info', 'workspace:root:set', 'workspace:context', 'research:list', 'research:create', 'research:read'].every(
    (name) => typeof backend.api[name] === 'function',
  ),
)

// —— 项目视图：Git Tree 与 Stage ——
const gitBefore = await backend.api['repo:git:tree']({}, app)
check('非 Git 工作区返回 isRepo=false', gitBefore.isRepo === false && gitBefore.error !== null)

execFileSync('git', ['-C', workspaceRoot, 'init'], { stdio: 'ignore' })
execFileSync('git', ['-C', workspaceRoot, 'config', 'user.email', 'smoke@example.com'])
execFileSync('git', ['-C', workspaceRoot, 'config', 'user.name', 'Smoke'])
await fsp.writeFile(path.join(workspaceRoot, 'README.md'), '# smoke')
execFileSync('git', ['-C', workspaceRoot, 'add', '.'], { stdio: 'ignore' })
execFileSync('git', ['-C', workspaceRoot, 'commit', '-m', 'init smoke'], { stdio: 'ignore' })

const gitAfter = await backend.api['repo:git:tree']({}, app)
check(
  'repo:git:tree 读取提交',
  gitAfter.isRepo === true &&
    gitAfter.commits.length >= 1 &&
    gitAfter.commits[0].subject.includes('init'),
)
check(
  'repo:git:tree 读取 worktree',
  gitAfter.worktrees.length >= 1 && gitAfter.worktrees[0].path.length > 0,
)

const readme = await backend.api['repo:readme']({}, app)
check(
  'repo:readme 读取工作区 README',
  readme.exists === true && readme.name === 'README.md' && readme.body.includes('smoke'),
)

await fsp.mkdir(path.join(workspaceRoot, 'Stage'), { recursive: true })
await fsp.writeFile(
  path.join(workspaceRoot, 'Stage', 'stage-demo.md'),
  '# Stage 演示\n\n## 目标\n- 验证 Stage 列表与摘要\n',
)
const stages = await backend.api['repo:stage:list']({}, app)
check(
  'repo:stage:list 读取标题与摘要',
  stages.stages.length === 1 &&
    stages.stages[0].title === 'Stage 演示' &&
    stages.stages[0].summary.includes('验证'),
)
const stageBody = await backend.api['repo:stage:read']({ name: 'stage-demo.md' }, app)
check('repo:stage:read 读回正文', stageBody.body.includes('Stage 演示'))

// —— API 文档静态服务 ——
const docsDir = path.join(workspaceRoot, 'docs', 'api')
await fsp.mkdir(path.join(docsDir, 'assets'), { recursive: true })
await fsp.writeFile(
  path.join(docsDir, 'index.html'),
  '<!doctype html><html><body><h1>API Docs</h1></body></html>',
)
await fsp.writeFile(path.join(docsDir, 'assets', 'style.css'), 'body { color: #111; }')

const docsInfo = await backend.api['docs:info']({}, app)
check(
  'docs:info 返回本地静态服务地址与文档目录',
  docsInfo.available === true &&
    docsInfo.serving === true &&
    docsInfo.dir === docsDir &&
    typeof docsInfo.url === 'string' &&
    /^http:\/\/127\.0\.0\.1:\d+\/$/.test(docsInfo.url),
  { url: docsInfo.url, dir: docsInfo.dir },
)
const docsFetch = servedFetches[0]
check('API 文档静态服务器已启动', typeof docsFetch === 'function')
if (typeof docsFetch === 'function') {
  const docsIndex = await docsFetch(new Request('http://127.0.0.1:45999/'))
  const docsHtml = await docsIndex.text()
  check(
    '/ 返回 index.html 静态页',
    docsIndex.status === 200 &&
      docsIndex.headers.get('content-type')?.includes('text/html') === true &&
      docsHtml.includes('API Docs'),
  )
  const docsCss = await docsFetch(new Request('http://127.0.0.1:45999/assets/style.css'))
  check(
    '/assets/style.css 返回 CSS 资源',
    docsCss.status === 200 &&
      docsCss.headers.get('content-type')?.includes('text/css') === true &&
      (await docsCss.text()).includes('color'),
  )
  const docsTraversal = await docsFetch(
    new Request('http://127.0.0.1:45999/assets/..%2f..%2fREADME.md'),
  )
  check(
    'API 文档服务拒绝路径穿越',
    docsTraversal.status === 400 && !(await docsTraversal.text()).includes('smoke'),
  )
  const docsPost = await docsFetch(
    new Request('http://127.0.0.1:45999/index.html', { method: 'POST' }),
  )
  check('API 文档服务只允许 GET / HEAD', docsPost.status === 405)
  const docsMissing = await docsFetch(new Request('http://127.0.0.1:45999/missing.html'))
  check('API 文档服务对不存在的页面返回 404', docsMissing.status === 404)
}

const empty = await backend.api['tasks:list']({}, app)
check('init 后任务集合为空', Array.isArray(empty.tasks) && empty.tasks.length === 0)

// —— Pending 暂缓归属清单 ——
const pendingDraft = await backend.api['tasks:create'](
  { draft: { title: '暂缓提案', bucket: 'pending', dueDate: '2026-12-31' } },
  app,
)
check(
  'tasks:create 支持 pending 归属并清空 dueDate',
  pendingDraft.task?.bucket === 'pending' && pendingDraft.task?.dueDate === null,
)
const pendingListed = await backend.api['tasks:list']({ view: 'pending' }, app)
check(
  'tasks:list 支持 pending 视图',
  pendingListed.tasks.length === 1 && pendingListed.tasks[0].id === pendingDraft.task.id,
)
const pendingNotToday = await backend.api['tasks:list']({ view: 'inbox' }, app)
check('pending 任务不出现在收件箱视图', pendingNotToday.tasks.length === 0)
await backend.api['tasks:delete']({ id: pendingDraft.task.id }, app)

const datedForPending = await backend.api['tasks:create'](
  { draft: { title: '带日期待暂缓', dueDate: '2026-12-25' } },
  app,
)
const movedViaApi = await backend.api['tasks:update'](
  { id: datedForPending.task.id, patch: { bucket: 'pending' } },
  app,
)
check(
  'tasks:update 移入 pending 清空 dueDate',
  movedViaApi.task?.bucket === 'pending' && movedViaApi.task?.dueDate === null,
)
await backend.api['tasks:delete']({ id: datedForPending.task.id }, app)

const created = await backend.api['tasks:create']({ draft: { title: '写回证据链', tags: ['evidence'] } }, app)
check('tasks:create 返回新任务', created.task?.title === '写回证据链' && created.task.status === 'open')

const listed = await backend.api['tasks:list']({}, app)
check('tasks:list 看到新任务', listed.tasks.length === 1, listed.tasks[0]?.id)

const updated = await backend.api['tasks:update'](
  { id: created.task.id, patch: { status: 'completed', notes: '已验收' } },
  app,
)
check('tasks:update 维护 completedAt', updated.task.status === 'completed' && updated.task.completedAt !== null)
check('completedAt 是 ISO 时间', !Number.isNaN(Date.parse(updated.task.completedAt)))

const completedOnly = await backend.api['tasks:list']({ status: 'completed' }, app)
check('tasks:list 支持状态过滤', completedOnly.tasks.length === 1 && completedOnly.tasks[0].id === created.task.id)

const viewLogbook = await backend.api['tasks:list']({ view: 'logbook' }, app)
check('tasks:list 支持视图过滤', viewLogbook.tasks.length === 1)

const status = await backend.api['mcp:status']({}, app)
check('MCP 已启动', status.running === true, { url: status.url, port: status.port })
check('MCP 生成 token', typeof status.token === 'string' && status.token.length > 0)
check('MCP 暴露 8 个工具', status.tools.total === 8)

const descriptorPath = path.join(state, 'data', 'mcp.json')
check('写入 mcp.json 描述文件', existsSync(descriptorPath))
if (existsSync(descriptorPath)) {
  const descriptor = JSON.parse(readFileSync(descriptorPath, 'utf8'))
  check('描述文件带 live url 与 token', descriptor.url === status.url && descriptor.token === status.token)
  check('描述文件包含客户端配置片段', Boolean(descriptor.config?.mcpServers?.['working-plane']?.url))
}

check('tjs.serve 注册了 fetch 处理器', typeof serverFetch === 'function')

const health = await serverFetch(new Request('http://127.0.0.1:45999/health'))
const healthBody = await health.json()
check('/health 无需鉴权', health.status === 200 && healthBody.status === 'ok')

const unauthorized = await serverFetch(
  new Request('http://127.0.0.1:45999/mcp', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize' }),
  }),
)
check('无 token 的 /mcp 返回 401', unauthorized.status === 401)

const rpc = async (body) => {
  const response = await serverFetch(
    new Request('http://127.0.0.1:45999/mcp', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${status.token}`,
      },
      body: JSON.stringify(body),
    }),
  )
  return { response, body: await response.json() }
}

const initialized = await rpc({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} })
check(
  'initialize 返回服务器信息',
  initialized.body.result?.serverInfo?.name === 'working-plane' &&
    initialized.body.result?.protocolVersion === '2025-06-18',
)
check('initialize 带 session 头', Boolean(initialized.response.headers.get('mcp-session-id')))

const tools = await rpc({ jsonrpc: '2.0', id: 2, method: 'tools/list' })
check('tools/list 返回全部工具', tools.body.result?.tools?.length === 8)

const listCall = await rpc({
  jsonrpc: '2.0',
  id: 3,
  method: 'tools/call',
  params: { name: 'list_tasks', arguments: {} },
})
check('tools/call list_tasks 返回任务', listCall.body.result?.structuredContent?.tasks?.length === 1)

const createCall = await rpc({
  jsonrpc: '2.0',
  id: 4,
  method: 'tools/call',
  params: { name: 'create_task', arguments: { title: 'Agent 创建的任务 明天', notes: '来自 MCP' } },
})
const agentTask = createCall.body.result?.structuredContent?.task
check('Agent 可以创建任务', typeof agentTask?.id === 'string' && agentTask.title.includes('明天'))

const updateCall = await rpc({
  jsonrpc: '2.0',
  id: 5,
  method: 'tools/call',
  params: { name: 'update_task', arguments: { id: agentTask.id, status: 'completed' } },
})
check('Agent 可以更新任务', updateCall.body.result?.structuredContent?.task?.status === 'completed')

const deleteCall = await rpc({
  jsonrpc: '2.0',
  id: 6,
  method: 'tools/call',
  params: { name: 'delete_task', arguments: { id: agentTask.id } },
})
check('Agent 可以删除任务', deleteCall.body.result?.isError !== true)

const badTool = await rpc({
  jsonrpc: '2.0',
  id: 7,
  method: 'tools/call',
  params: { name: 'no_such_tool', arguments: {} },
})
check('未知工具返回 isError', badTool.body.result?.isError === true)

const afterDelete = await backend.api['tasks:list']({}, app)
check('MCP 写入对页面 API 可见', afterDelete.tasks.length === 1)

// MCP update_task 移入 Pending 也应由领域层清空 dueDate。
const mcpDated = await rpc({
  jsonrpc: '2.0',
  id: 11,
  method: 'tools/call',
  params: {
    name: 'create_task',
    arguments: { title: 'MCP 带日期待暂缓', dueDate: '2026-12-31' },
  },
})
const mcpDatedTask = mcpDated.body.result?.structuredContent?.task
const mcpPendingUpdate = await rpc({
  jsonrpc: '2.0',
  id: 12,
  method: 'tools/call',
  params: { name: 'update_task', arguments: { id: mcpDatedTask?.id, bucket: 'pending' } },
})
const mcpPendingTask = mcpPendingUpdate.body.result?.structuredContent?.task
check(
  'MCP update_task 移入 pending 清空 dueDate',
  mcpPendingTask?.bucket === 'pending' && mcpPendingTask?.dueDate === null,
)
await backend.api['tasks:delete']({ id: mcpDatedTask.id }, app)

const onDisk = JSON.parse(readFileSync(path.join(workspaceData, 'tasks.json'), 'utf8'))
check('tasks.json 与 API 状态一致', onDisk.length === 1 && onDisk[0].status === 'completed')

// —— 协作记录：备忘录 / 提交 / 评论 ——
check(
  'api 暴露协作记录处理器',
  [
    'activity:list',
    'activity:memo:create',
    'activity:memo:update',
    'activity:memo:read',
    'activity:submission:create',
    'activity:review:create',
    'activity:review:read',
  ].every((name) => typeof backend.api[name] === 'function'),
)

const memoCreated = await backend.api['activity:memo:create'](
  {
    taskId: created.task.id,
    title: '实现笔记',
    body: '# 方案\n- 用文件保存正文',
    actor: { kind: 'human', name: 'Lola', modelId: null },
  },
  app,
)
check('activity:memo:create 返回摘要', memoCreated.memo?.summary.includes('方案'))
check(
  '备忘录正文写入 Memo 文件夹',
  existsSync(path.join(workspaceData, 'Memo', `${memoCreated.memo.id}.md`)),
)

const memoBody = await backend.api['activity:memo:read']({ id: memoCreated.memo.id }, app)
check('activity:memo:read 读取正文', memoBody.body.includes('用文件保存正文'))

const memoUpdated = await backend.api['activity:memo:update'](
  { id: memoCreated.memo.id, title: '实现笔记 v2', body: '# 方案\n- 改为索引 + 文件' },
  app,
)
check(
  'activity:memo:update 更新标题与摘要',
  memoUpdated.memo.title === '实现笔记 v2' && memoUpdated.memo.summary.includes('索引'),
)

const submission = await backend.api['activity:submission:create'](
  {
    taskId: created.task.id,
    actor: { kind: 'agent', name: 'Claude', modelId: 'claude-sonnet-4.5' },
    hash: 'abc123',
    machine: 'build-01',
    note: '完成',
  },
  app,
)
check('activity:submission:create 记录提交人', submission.submission?.actor?.modelId === 'claude-sonnet-4.5')

const review = await backend.api['activity:review:create'](
  {
    taskId: created.task.id,
    body: '## 评审\n通过',
    kind: 'detail',
    rating: 5,
    actor: { kind: 'agent', name: 'Claude', modelId: null },
  },
  app,
)
check(
  '详细评论写入 Review 文件夹',
  existsSync(path.join(workspaceData, 'Review', `${review.review.id}.md`)),
)

const reviewBody = await backend.api['activity:review:read']({ id: review.review.id }, app)
check('activity:review:read 读回评论正文', reviewBody.body.includes('通过'))

const activity = await backend.api['activity:list']({ taskId: created.task.id }, app)
check(
  'activity:list 汇总三类记录',
  activity.activity.memos.length === 1 &&
    activity.activity.submissions.length === 1 &&
    activity.activity.reviews.length === 1,
)
check('activity:list 不返回正文', activity.activity.memos[0]?.body === undefined)

// —— 研究报告与上下文地图 ——
const research = await backend.api['research:create'](
  { title: '存储设计调研', body: '## 结论\n- 数据随 Git 仓库走' },
  app,
)
check('research:create 返回摘要', research.report?.summary.includes('Git'))
check(
  '报告写入 Research 文件夹',
  existsSync(path.join(workspaceData, 'Research', `${research.report.id}.md`)),
)

const researchBody = await backend.api['research:read']({ id: research.report.id }, app)
check('research:read 读回正文', researchBody.body.includes('数据随 Git'))

const researchList = await backend.api['research:list']({}, app)
check('research:list 返回报告', researchList.reports.length === 1)

const contextResult = await backend.api['workspace:context']({}, app)
const contextKinds = new Set(contextResult.context.entries.map((entry) => entry.kind))
check(
  '上下文地图包含四类条目',
  ['task-note', 'memo', 'review', 'research'].every((kind) => contextKinds.has(kind)),
  [...contextKinds],
)
check('上下文地图写入 context-map.json', existsSync(path.join(workspaceData, 'context-map.json')))
check(
  '上下文条目都带 URI 与摘要',
  contextResult.context.entries.every(
    (entry) => entry.uri.startsWith('workingplane://') && entry.summary.length > 0,
  ),
)

const statusAfterCalls = await backend.api['mcp:status']({}, app)
check('mcp:status 统计调用次数', statusAfterCalls.calls >= 4, statusAfterCalls.calls)

// —— MCP 协作记录工具 ——
const activityListCall = await rpc({
  jsonrpc: '2.0',
  id: 8,
  method: 'tools/call',
  params: { name: 'list_activity', arguments: { id: created.task.id } },
})
check(
  'list_activity 返回三类记录',
  activityListCall.body.result?.structuredContent?.activity?.memos?.length === 1 &&
    activityListCall.body.result?.structuredContent?.activity?.submissions?.length === 1,
)

const mcpSubmission = await rpc({
  jsonrpc: '2.0',
  id: 9,
  method: 'tools/call',
  params: {
    name: 'record_submission',
    arguments: {
      id: created.task.id,
      actorName: 'Agent',
      modelId: 'claude-sonnet-4.5',
      hash: 'mcp001',
      machine: 'mcp-runner',
      note: '来自 MCP',
    },
  },
})
const mcpSubmissionRecord = mcpSubmission.body.result?.structuredContent?.submission
check(
  'record_submission 记录提交',
  mcpSubmissionRecord?.hash === 'mcp001' && mcpSubmissionRecord?.actor?.modelId === 'claude-sonnet-4.5',
)

const mcpReview = await rpc({
  jsonrpc: '2.0',
  id: 10,
  method: 'tools/call',
  params: {
    name: 'add_review',
    arguments: {
      id: created.task.id,
      body: '## MCP 评审\n通过',
      kind: 'detail',
      rating: 4,
      actorName: 'Reviewer',
    },
  },
})
const mcpReviewRecord = mcpReview.body.result?.structuredContent?.review
check(
  'add_review 写详细评论文件',
  mcpReviewRecord?.kind === 'detail' &&
    existsSync(path.join(workspaceData, 'Review', `${mcpReviewRecord.id}.md`)),
)

// —— 删除记录与任务联动清理 ——
const deletedMemo = await backend.api['activity:delete'](
  { kind: 'memo', id: memoCreated.memo.id },
  app,
)
check('activity:delete 删除备忘录', deletedMemo.ok === true)
check(
  '删除备忘录同时移除正文文件',
  !existsSync(path.join(workspaceData, 'Memo', `${memoCreated.memo.id}.md`)),
)

const deletedReview = await backend.api['activity:delete'](
  { kind: 'review', id: mcpReviewRecord.id },
  app,
)
check('activity:delete 删除评论', deletedReview.ok === true)
check(
  '删除评论同时移除正文文件',
  !existsSync(path.join(workspaceData, 'Review', `${mcpReviewRecord.id}.md`)),
)

await backend.api['tasks:delete']({ id: created.task.id }, app)
const afterTaskDelete = await backend.api['activity:list']({ taskId: created.task.id }, app)
check(
  '删除任务联动清理协作记录',
  afterTaskDelete.activity.memos.length === 0 &&
    afterTaskDelete.activity.submissions.length === 0 &&
    afterTaskDelete.activity.reviews.length === 0,
)

// —— 常驻 Agent：pi RPC 运行时 ——
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const waitFor = async (predicate, timeoutMs = 5000) => {
  const deadline = Date.now() + timeoutMs
  for (;;) {
    const value = predicate()
    if (value) return value
    if (Date.now() > deadline) throw new Error('waitFor timeout')
    await sleep(20)
  }
}
const agentEvent = (runId, kind) =>
  pushed.find(
    (item) =>
      item.channel === 'agent:event' &&
      item.payload?.runId === runId &&
      item.payload?.kind === kind,
  )
const eventsFor = (runId) =>
  pushed
    .filter((item) => item.channel === 'agent:event' && item.payload?.runId === runId)
    .map((item) => item.payload)

check(
  'api 暴露常驻 Agent 处理器',
  ['agent:info', 'agent:send', 'agent:respond', 'agent:stop', 'agent:reset', 'agent:set', 'agent:threads'].every(
    (name) => typeof backend.api[name] === 'function',
  ),
)

const agentInitial = await backend.api['agent:info']({}, app)
check(
  'agent:info 探测到 pi CLI 与凭证',
  agentInitial.installed === true &&
    agentInitial.version === '1.11.0' &&
    agentInitial.loggedIn === true,
  { installed: agentInitial.installed, version: agentInitial.version, loggedIn: agentInitial.loggedIn },
)
check(
  'agent:info 默认 confirm 且已注入内部 MCP',
  agentInitial.policy === 'confirm' &&
    agentInitial.model === null &&
    agentInitial.mcp === true &&
    agentInitial.cwd === workspaceRoot &&
    agentInitial.running === false,
  { policy: agentInitial.policy, mcp: agentInitial.mcp, cwd: agentInitial.cwd },
)

const generatedMcpPath = path.join(state, 'data', 'pi-agent', 'mcp.json')
check('生成运行时 pi agent dir 的 mcp.json', existsSync(generatedMcpPath))
if (existsSync(generatedMcpPath)) {
  const raw = readFileSync(generatedMcpPath, 'utf8')
  const parsed = JSON.parse(raw)
  const entry = parsed.mcpServers?.['working-plane']
  check(
    'mcp.json 使用环境变量占位符且不落盘 token',
    entry?.headers?.Authorization === 'Bearer ${WORKING_PLANE_MCP_TOKEN}' &&
      !raw.includes(status.token),
  )
  check('mcp.json 保留用户原有 MCP 服务器', Boolean(parsed.mcpServers?.user))
}
check(
  'agent dir 符号链接用户设置文件',
  existsSync(path.join(state, 'data', 'pi-agent', 'settings.json')),
)
const gatePath = path.join(state, 'data', 'pi-extensions', 'working-plane-gate.ts')
check(
  '生成工具确认门扩展',
  existsSync(gatePath) && readFileSync(gatePath, 'utf8').includes('tool_call'),
)

pushed.length = 0
const agentSend1 = await backend.api['agent:send']({ text: '你好' }, app)
check(
  'agent:send 接受消息并返回 runId',
  agentSend1.ok === true && typeof agentSend1.runId === 'string',
  agentSend1,
)
const agentDone1 = await waitFor(() => agentEvent(agentSend1.runId, 'done'))
const agentEvents1 = eventsFor(agentSend1.runId)
check(
  'agent:event 流式推送 delta 文本',
  agentEvents1.some((event) => event.kind === 'delta' && event.text === '你好，') &&
    agentEvents1.some((event) => event.kind === 'delta' && event.text === '我是 pi'),
  agentEvents1.map((event) => event.kind),
)
check(
  'agent:done 汇总文本、会话与工具步骤',
  agentDone1.payload?.text === '你好，我是 pi' &&
    agentDone1.payload?.sessionId === 'fake-session-1' &&
    agentDone1.payload?.tools?.length === 2,
  agentDone1.payload,
)
const fakeRecord = JSON.parse(readFileSync(fakeRecordPath, 'utf8'))
check(
  'pi 以 rpc 模式带 agent-dir 与确认扩展启动',
  fakeRecord.argv.includes('--mode') &&
    fakeRecord.argv.includes('rpc') &&
    fakeRecord.argv.includes('--agent-dir') &&
    fakeRecord.argv.includes('--extension') &&
    fakeRecord.argv.includes('--name'),
  fakeRecord.argv,
)
check(
  'token 只通过子进程环境变量注入',
  fakeRecord.hasToken === true && fakeRecord.tokenLength === status.token.length,
  { hasToken: fakeRecord.hasToken, tokenLength: fakeRecord.tokenLength },
)
const agentRunning = await backend.api['agent:info']({}, app)
check(
  'agent:info 反映运行中与恢复的会话',
  agentRunning.running === true &&
    agentRunning.sessionId === 'fake-session-1' &&
    typeof agentRunning.lastAt === 'string',
  { running: agentRunning.running, sessionId: agentRunning.sessionId },
)

pushed.length = 0
const confirmSend = await backend.api['agent:send']({ text: 'need confirm' }, app)
const confirmPerm = await waitFor(() => agentEvent(confirmSend.runId, 'permission'))
check(
  '确认事件带 requestId、标题与参数摘要',
  confirmPerm.payload?.requestId === 'perm-1' &&
    confirmPerm.payload?.title.includes('bash') &&
    confirmPerm.payload?.message.includes('echo hello'),
  confirmPerm.payload,
)
const responded = await backend.api['agent:respond']({ requestId: 'perm-1', allow: true }, app)
const confirmDone = await waitFor(() => agentEvent(confirmSend.runId, 'done'))
check(
  '允许后 pi 继续并完成',
  responded.ok === true && confirmDone.payload?.text === '已允许',
  confirmDone.payload,
)

pushed.length = 0
const slowSend = await backend.api['agent:send']({ text: 'slow' }, app)
await waitFor(() =>
  pushed.some(
    (item) =>
      item.channel === 'agent:event' &&
      item.payload?.runId === slowSend.runId &&
      item.payload?.kind === 'delta' &&
      item.payload?.text === '思考中',
  ),
)
const stopped = await backend.api['agent:stop']({}, app)
const stopError = pushed.find(
  (item) =>
    item.channel === 'agent:event' &&
    item.payload?.runId === slowSend.runId &&
    item.payload?.kind === 'error',
)
check(
  'agent:stop 中断运行并上报已停止',
  stopped.ok === true && stopError?.payload?.message === '已停止',
  stopError?.payload,
)

const setPrefs = await backend.api['agent:set']({ policy: 'read', model: 'test/model-x' }, app)
check(
  'agent:set 更新权限与模型',
  setPrefs.policy === 'read' && setPrefs.model === 'test/model-x',
  { policy: setPrefs.policy, model: setPrefs.model },
)
pushed.length = 0
const readSend = await backend.api['agent:send']({ text: 'read only check' }, app)
const readDone = await waitFor(() => agentEvent(readSend.runId, 'done'))
check('只读档位正常完成', readDone.payload?.text === '只读模式', readDone.payload)
const readRecord = JSON.parse(readFileSync(fakeRecordPath, 'utf8'))
check(
  '重启后应用只读白名单、模型并恢复会话',
  readRecord.argv.includes('--tools') &&
    readRecord.argv.includes('read,grep,find,ls') &&
    readRecord.argv.includes('--model') &&
    readRecord.argv.includes('test/model-x') &&
    readRecord.argv.includes('--session'),
  readRecord.argv,
)

const reset = await backend.api['agent:reset']({}, app)
const threads = await backend.api['agent:threads']({}, app)
const resetInfo = await backend.api['agent:info']({}, app)
check(
  'agent:reset 清空会话指针并结束进程',
  reset.ok === true &&
    threads.thread === null &&
    resetInfo.sessionId === null &&
    resetInfo.running === false,
  { thread: threads.thread, running: resetInfo.running },
)
const emptySend = await backend.api['agent:send']({ text: '   ' }, app)
check('agent:send 拒绝空消息', emptySend.ok === false && typeof emptySend.error === 'string')

// —— 切换工作区 ——
const secondRoot = path.join(state, 'home', 'SecondWorkspace')
const switched = await backend.api['workspace:root:set']({ root: secondRoot }, app)
check(
  '切换工作区后指向新的 .agentworkingplane',
  switched.dataDir === path.join(secondRoot, '.agentworkingplane') &&
    existsSync(switched.dataDir),
)
const freshTasks = await backend.api['tasks:list']({}, app)
check('新工作区任务为空', freshTasks.tasks.length === 0)
const configAfterSwitch = JSON.parse(
  readFileSync(path.join(state, 'data', 'workspace.json'), 'utf8'),
)
check('根目录指针已更新', configAfterSwitch.root === secondRoot)

await backend.onQuit(app)

// —— 旧数据迁移：从应用数据目录复制到 .agentworkingplane ——
const legacyState = path.join(root, 'legacy-state')
for (const dir of ['data', 'home', 'cache']) {
  mkdirSync(path.join(legacyState, dir), { recursive: true })
}
const legacyTask = { ...created.task, id: 'legacy-task-1', title: '旧任务' }
await fsp.writeFile(
  path.join(legacyState, 'data', 'tasks.json'),
  JSON.stringify([legacyTask], null, 2),
)
await fsp.mkdir(path.join(legacyState, 'data', 'Memo'), { recursive: true })
await fsp.writeFile(path.join(legacyState, 'data', 'Memo', 'old-memo.md'), '# 旧备忘')
await fsp.writeFile(
  path.join(legacyState, 'data', 'task-activity.json'),
  JSON.stringify({
    memos: [
      {
        id: 'old-memo',
        taskId: 'legacy-task-1',
        title: '旧备忘',
        summary: '旧备忘',
        actor: { kind: 'human', name: 'Lola', modelId: null },
        createdAt: '2026-12-01T00:00:00.000Z',
        updatedAt: '2026-12-01T00:00:00.000Z',
        file: 'Memo/old-memo.md',
      },
    ],
    submissions: [],
    reviews: [],
  }),
)

const legacyApp = {
  ...app,
  paths: async () => ({
    data: path.join(legacyState, 'data'),
    home: path.join(legacyState, 'home'),
    cache: path.join(legacyState, 'cache'),
  }),
}
await backend.init(legacyApp)

const legacyRoot = path.join(legacyState, 'home', 'AgenticWorkingPlane', '.agentworkingplane')
const migrated = await backend.api['tasks:list']({}, legacyApp)
check(
  '旧任务迁移到 .agentworkingplane',
  migrated.tasks.length === 1 && migrated.tasks[0].title === '旧任务',
)
check('旧备忘录正文一并复制', existsSync(path.join(legacyRoot, 'Memo', 'old-memo.md')))

await backend.onQuit(legacyApp)
console.log(failed ? `BACKEND SMOKE FAILED (${failed})` : 'BACKEND SMOKE OK')
process.exit(failed ? 1 : 0)
