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
import { existsSync, mkdirSync, mkdtempSync, readFileSync } from 'node:fs'
import fsp from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const root = mkdtempSync(path.join(tmpdir(), 'working-plane-backend-smoke-'))
const state = path.join(root, 'state')
const outfile = path.join(root, 'backend.mjs')
for (const dir of ['data', 'home', 'cache']) mkdirSync(path.join(state, dir), { recursive: true })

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

/** 捕获 tjs.serve 注册的 fetch 处理器，让 smoke 能直接发请求。 */
let serverFetch = null
globalThis.tjs = {
  env: { HOME: path.join(state, 'home') },
  async stat(target) {
    const info = await fsp.stat(target)
    return { size: info.size, isDirectory: info.isDirectory(), mtim: info.mtime }
  },
  makeDir: (target) => fsp.mkdir(target, { recursive: true }),
  async readFile(target) {
    return new Uint8Array(await fsp.readFile(target))
  },
  writeFile: (target, data) => fsp.writeFile(target, data),
  rename: (from, to) => fsp.rename(from, to),
  remove: (target) => fsp.rm(target, { recursive: true, force: true }),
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
    const child = spawnProcess(command, rest, {
      cwd: options.cwd,
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    const collect = (stream) =>
      stream === null
        ? null
        : {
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
    return {
      pid: child.pid ?? 0,
      stdout: collect(child.stdout),
      stderr: collect(child.stderr),
      wait: () => new Promise((resolve) => child.on('close', (code) => resolve({ exit_status: code ?? 0 }))),
      kill: (signal) => child.kill(signal),
    }
  },
  serve({ fetch, port }) {
    serverFetch = fetch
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
  push: () => {},
}

let failed = 0
const check = (label, ok, extra) => {
  if (!ok) failed += 1
  const suffix = extra === undefined ? '' : ` — ${JSON.stringify(extra)}`
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${suffix}`)
}

const backend = await import(pathToFileURL(outfile).href)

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

const empty = await backend.api['tasks:list']({}, app)
check('init 后任务集合为空', Array.isArray(empty.tasks) && empty.tasks.length === 0)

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
