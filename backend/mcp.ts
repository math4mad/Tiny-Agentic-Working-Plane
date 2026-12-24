import type {
  Task,
  TaskBucket,
  TaskDraft,
  TaskPatch,
  TaskPriority,
  TaskStatus,
} from '../src/domain/task'
import type { Actor } from '../src/domain/activity'
import { VIEW_IDS, type ViewId } from '../src/domain/views'
import { createReview, createSubmission, listActivity } from './activity'
import { createTask, deleteTask, getTask, listTasks, updateTask } from './tasks'

/**
 * MCP 服务（Model Context Protocol）。
 *
 * 传输：Streamable HTTP
 *   POST /mcp     JSON-RPC（初始化、工具发现、工具调用）
 *   GET  /health  健康检查（无需鉴权）
 *
 * 鉴权：`Authorization: Bearer <token>`（或 `?token=`），token 由后端生成并写入
 * 应用数据目录的 `mcp.json`，只有本机进程能读到。
 */

/** JSON 值（JSON-RPC 载荷的递归类型）。 */
export type Json = null | boolean | number | string | Json[] | { [key: string]: Json }

/** MCP 服务器启动后的句柄。 */
export interface McpServerHandle {
  port: number
  url: string
  close(): Promise<void>
}

/** 创建 MCP 服务器的参数。 */
export interface McpServerOptions {
  port: number
  token: string
  version: string
  onCall?: () => void
  onLog?: (message: string) => void
}

/** 服务器协议版本。 */
export const PROTOCOL_VERSION = '2025-06-18'

/** 服务器名称，同时用于 `mcp.json` 的配置键。 */
export const SERVER_NAME = 'working-plane'

/** 一个 MCP 工具的定义。 */
interface McpTool {
  name: string
  description: string
  inputSchema: Json
}

/** 任务字段的 JSON Schema 片段，避免在多个工具里重复。 */
const TASK_FIELDS: Record<string, Json> = {
  notes: { type: 'string', description: '任务备注 / 上下文' },
  bucket: {
    type: 'string',
    enum: ['inbox', 'today', 'anytime', 'someday', 'pending'],
    description: '归属清单：收件箱 / 今天 / 随时 / 某天 / Pending 暂缓（提出了但暂不执行）',
  },
  dueDate: {
    type: ['string', 'null'],
    description: '到期日，格式 yyyy-mm-dd；null 表示不安排日期',
  },
  tags: { type: 'array', items: { type: 'string' }, description: '标签列表' },
  priority: {
    type: 'string',
    enum: ['high', 'medium', 'low'],
    description: '优先级：high / medium / low',
  },
  projectId: {
    type: ['string', 'null'],
    description: '所属项目 id；null 表示不归属项目',
  },
  pinned: { type: 'boolean', description: '是否置顶（置顶任务排在同一状态分组的更前）' },
}

/** 暴露给 Agent 的工具集合。 */
export const MCP_TOOLS: McpTool[] = [
  {
    name: 'list_tasks',
    description: '列出任务，可按状态、归属清单或界面视图过滤。',
    inputSchema: {
      type: 'object',
      properties: {
        status: {
          type: 'string',
          enum: ['open', 'in_progress', 'completed'],
          description: '任务状态',
        },
        bucket: {
          type: 'string',
          enum: ['inbox', 'today', 'anytime', 'someday'],
          description: '归属清单',
        },
        view: {
          type: 'string',
          enum: ['inbox', 'today', 'upcoming', 'anytime', 'someday', 'pending', 'logbook'],
          description: '按界面视图过滤（与侧栏一致）',
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'get_task',
    description: '按 id 读取单个任务的完整内容。',
    inputSchema: {
      type: 'object',
      properties: { id: { type: 'string', description: '任务 id' } },
      required: ['id'],
      additionalProperties: false,
    },
  },
  {
    name: 'create_task',
    description: '创建任务。标题必填，其余字段可选。',
    inputSchema: {
      type: 'object',
      properties: {
        title: { type: 'string', description: '任务标题（1–140 字符）' },
        ...TASK_FIELDS,
      },
      required: ['title'],
      additionalProperties: false,
    },
  },
  {
    name: 'update_task',
    description: '局部更新任务：标题、备注、归属、状态、日期与标签。',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: '任务 id' },
        title: { type: 'string', description: '新标题' },
        status: {
          type: 'string',
          enum: ['open', 'in_progress', 'completed'],
          description: 'open = 待办，in_progress = 进行中，completed = 已完成（进入日志）',
        },
        ...TASK_FIELDS,
      },
      required: ['id'],
      additionalProperties: false,
    },
  },
  {
    name: 'delete_task',
    description: '删除任务（不可恢复）。',
    inputSchema: {
      type: 'object',
      properties: { id: { type: 'string', description: '任务 id' } },
      required: ['id'],
      additionalProperties: false,
    },
  },
  {
    name: 'list_activity',
    description: '读取任务的协作记录：备忘录、提交与评论（只有摘要，不含正文）。',
    inputSchema: {
      type: 'object',
      properties: { id: { type: 'string', description: '任务 id' } },
      required: ['id'],
      additionalProperties: false,
    },
  },
  {
    name: 'record_submission',
    description: '记录一次提交：默认 Agent，可标注模型 id、提交 hash、机器与说明。',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: '任务 id' },
        actorKind: {
          type: 'string',
          enum: ['agent', 'human'],
          description: '提交人类型，默认 agent',
        },
        actorName: { type: 'string', description: '提交人名称，默认 Agent / Human' },
        modelId: { type: 'string', description: '模型 id（Agent 提交时填写）' },
        hash: { type: 'string', description: '提交 hash' },
        machine: { type: 'string', description: '提交机器' },
        note: { type: 'string', description: '一句话说明' },
      },
      required: ['id'],
      additionalProperties: false,
    },
  },
  {
    name: 'add_review',
    description: '给任务添加评论：评分 1–5；kind=detail 时正文写入 Review 文件夹。',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: '任务 id' },
        body: { type: 'string', description: '评论正文（支持 Markdown）' },
        rating: { type: 'number', description: '1–5 分，默认 5' },
        kind: {
          type: 'string',
          enum: ['short', 'detail'],
          description: 'short = 内联简短评论，detail = 写入文件的长评论',
        },
        actorKind: {
          type: 'string',
          enum: ['agent', 'human'],
          description: '评论人类型，默认 agent',
        },
        actorName: { type: 'string', description: '评论人名称' },
        modelId: { type: 'string', description: '模型 id（Agent 评论时填写）' },
      },
      required: ['id', 'body'],
      additionalProperties: false,
    },
  },
]

/** 工具返回的统一结构（文本 + 结构化内容）。 */
function toolResult(data: unknown): Json {
  return {
    content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
    structuredContent: data as Json,
  }
}

/** 工具失败时按 MCP 约定返回 `isError`，而不是 JSON-RPC 错误。 */
function toolError(message: string): Json {
  return { content: [{ type: 'text', text: message }], isError: true }
}

/** 读取字符串参数。 */
function stringArg(args: Record<string, Json>, key: string): string | undefined {
  const value = args[key]
  return typeof value === 'string' ? value : undefined
}

/** 读取字符串数组参数。 */
function stringArrayArg(args: Record<string, Json>, key: string): string[] | undefined {
  const value = args[key]
  if (!Array.isArray(value)) return undefined
  return value.filter((item): item is string => typeof item === 'string')
}

/** 读取合法视图参数（未知值视为未指定）。 */
function viewArg(args: Record<string, Json>): ViewId | undefined {
  const value = stringArg(args, 'view')
  return value !== undefined && (VIEW_IDS as readonly string[]).includes(value)
    ? (value as ViewId)
    : undefined
}

/** 读取布尔参数。 */
function booleanArg(args: Record<string, Json>, key: string): boolean | undefined {
  const value = args[key]
  return typeof value === 'boolean' ? value : undefined
}

/** 把工具参数装配为新建草稿。 */
function draftFrom(args: Record<string, Json>): TaskDraft {
  const title = stringArg(args, 'title')
  if (title === undefined) throw new Error('缺少 title')
  const dueDate = args.dueDate
  const projectId = args.projectId
  return {
    title,
    notes: stringArg(args, 'notes'),
    bucket: stringArg(args, 'bucket') as TaskBucket | undefined,
    priority: stringArg(args, 'priority') as TaskPriority | undefined,
    projectId: projectId === null || typeof projectId === 'string' ? projectId : undefined,
    dueDate: dueDate === null ? null : typeof dueDate === 'string' ? dueDate : undefined,
    tags: stringArrayArg(args, 'tags'),
    pinned: booleanArg(args, 'pinned'),
  }
}

/** 把工具参数装配为局部更新。 */
function patchFrom(args: Record<string, Json>): TaskPatch {
  const dueDate = args.dueDate
  const projectId = args.projectId
  const patch: TaskPatch = {
    title: stringArg(args, 'title'),
    notes: stringArg(args, 'notes'),
    bucket: stringArg(args, 'bucket') as TaskBucket | undefined,
    status: stringArg(args, 'status') as TaskStatus | undefined,
    priority: stringArg(args, 'priority') as TaskPriority | undefined,
    tags: stringArrayArg(args, 'tags'),
    pinned: booleanArg(args, 'pinned'),
  }
  if (projectId === null || typeof projectId === 'string') patch.projectId = projectId
  if (dueDate === null || typeof dueDate === 'string') patch.dueDate = dueDate
  return patch
}

/** 读取数字参数。 */
function numberArg(args: Record<string, Json>, key: string): number | undefined {
  const value = args[key]
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}

/** 把提交人参数装配为 Actor。 */
function actorFrom(args: Record<string, Json>): Actor {
  const kind = stringArg(args, 'actorKind') === 'human' ? 'human' : 'agent'
  return {
    kind,
    name: stringArg(args, 'actorName') ?? (kind === 'agent' ? 'Agent' : 'Human'),
    modelId: stringArg(args, 'modelId') ?? null,
  }
}

/** 执行一个工具调用。 */
async function callTool(name: string, rawArgs: Json): Promise<Json> {
  const args = (typeof rawArgs === 'object' && rawArgs !== null && !Array.isArray(rawArgs)
    ? rawArgs
    : {}) as Record<string, Json>

  switch (name) {
    case 'list_tasks': {
      const tasks = await listTasks({
        status: stringArg(args, 'status') as TaskStatus | undefined,
        bucket: stringArg(args, 'bucket') as TaskBucket | undefined,
        view: viewArg(args),
      })
      return toolResult({ tasks })
    }
    case 'get_task': {
      const id = stringArg(args, 'id')
      if (!id) throw new Error('缺少 id')
      const task: Task | null = await getTask(id)
      if (!task) throw new Error(`任务不存在：${id}`)
      return toolResult({ task })
    }
    case 'create_task': {
      const task = await createTask(draftFrom(args))
      return toolResult({ task })
    }
    case 'update_task': {
      const id = stringArg(args, 'id')
      if (!id) throw new Error('缺少 id')
      const task = await updateTask(id, patchFrom(args))
      return toolResult({ task })
    }
    case 'delete_task': {
      const id = stringArg(args, 'id')
      if (!id) throw new Error('缺少 id')
      await deleteTask(id)
      return toolResult({ ok: true })
    }
    case 'list_activity': {
      const id = stringArg(args, 'id')
      if (!id) throw new Error('缺少 id')
      return toolResult({ activity: await listActivity(id) })
    }
    case 'record_submission': {
      const id = stringArg(args, 'id')
      if (!id) throw new Error('缺少 id')
      const submission = await createSubmission({
        taskId: id,
        actor: actorFrom(args),
        hash: stringArg(args, 'hash') ?? '',
        machine: stringArg(args, 'machine') ?? '',
        note: stringArg(args, 'note') ?? '',
      })
      return toolResult({ submission })
    }
    case 'add_review': {
      const id = stringArg(args, 'id')
      if (!id) throw new Error('缺少 id')
      const body = stringArg(args, 'body')
      if (body === undefined || body.trim().length === 0) throw new Error('缺少 body')
      const review = await createReview({
        taskId: id,
        body,
        rating: numberArg(args, 'rating') ?? 5,
        kind: stringArg(args, 'kind') === 'detail' ? 'detail' : 'short',
        actor: actorFrom(args),
      })
      return toolResult({ review })
    }
    default:
      throw new Error(`未知工具：${name}`)
  }
}

/** JSON-RPC 请求体。 */
interface RpcRequest {
  jsonrpc: '2.0'
  id?: string | number | null
  method: string
  params?: Json
}

/** 创建 MCP 服务器；`start()` 之后才开始监听。 */
export function createMcpServer(options: McpServerOptions): { start(): Promise<McpServerHandle> } {
  const sessionId = crypto.randomUUID()
  const log = options.onLog ?? (() => {})

  /** 校验 Bearer token。 */
  const authorized = (request: Request): boolean => {
    const header = request.headers.get('authorization') ?? ''
    const bearer = /^Bearer\s+(.+)$/i.exec(header.trim())?.[1]?.trim()
    if (bearer === options.token) return true
    try {
      return new URL(request.url).searchParams.get('token') === options.token
    } catch {
      return false
    }
  }

  /** 处理单条 JSON-RPC 消息；通知类消息返回 null。 */
  async function handleRpc(message: RpcRequest): Promise<Json | null> {
    const id = message.id ?? null
    const respond = (result: unknown): Json => ({ jsonrpc: '2.0', id, result: result as Json })

    switch (message.method) {
      case 'initialize':
        return respond({
          protocolVersion: PROTOCOL_VERSION,
          capabilities: { tools: {} },
          serverInfo: { name: SERVER_NAME, title: 'Working Plane', version: options.version },
          instructions:
            'Working Plane 任务服务：用 list_tasks 读取任务，create_task/update_task/delete_task 写回；用 list_activity 读取协作记录，record_submission/add_review 回填提交与评论。',
        })
      case 'notifications/initialized':
        return null
      case 'ping':
        return respond({})
      case 'tools/list':
        return respond({ tools: MCP_TOOLS })
      case 'tools/call': {
        const params = (message.params ?? {}) as Record<string, Json>
        const name = typeof params.name === 'string' ? params.name : ''
        options.onCall?.()
        try {
          return respond(await callTool(name, (params.arguments ?? {}) as Json))
        } catch (cause) {
          return respond(toolError(cause instanceof Error ? cause.message : '工具执行失败'))
        }
      }
      default:
        return {
          jsonrpc: '2.0',
          id,
          error: { code: -32601, message: `未知方法：${message.method}` },
        }
    }
  }

  /** 解析请求体并批量处理。 */
  async function handleBody(text: string): Promise<{ body: string; status: number }> {
    let parsed: unknown
    try {
      parsed = JSON.parse(text) as unknown
    } catch {
      return {
        body: JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'JSON 解析失败' } }),
        status: 400,
      }
    }

    const batch = Array.isArray(parsed)
    const messages: unknown[] = Array.isArray(parsed) ? parsed : [parsed]
    const responses: Json[] = []

    for (const item of messages) {
      const candidate = item as Partial<RpcRequest> | null
      if (!candidate || candidate.jsonrpc !== '2.0' || typeof candidate.method !== 'string') {
        responses.push({ jsonrpc: '2.0', id: null, error: { code: -32600, message: '无效的 JSON-RPC 请求' } })
        continue
      }
      const response = await handleRpc(candidate as RpcRequest)
      if (response !== null) responses.push(response)
    }

    if (responses.length === 0) return { body: '', status: 202 }
    return { body: JSON.stringify(batch ? responses : responses[0]), status: 200 }
  }

  /** 统一响应头。 */
  const headers = (extra?: Record<string, string>): Headers => {
    const result = new Headers({
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'mcp-session-id': sessionId,
    })
    for (const [key, value] of Object.entries(extra ?? {})) result.set(key, value)
    return result
  }

  /** HTTP 入口。 */
  async function handleFetch(request: Request): Promise<Response> {
    const url = new URL(request.url)

    if (request.method === 'GET' && url.pathname === '/health') {
      return new Response(
        JSON.stringify({
          status: 'ok',
          name: SERVER_NAME,
          version: options.version,
          protocol: PROTOCOL_VERSION,
          tools: MCP_TOOLS.length,
        }),
        { status: 200, headers: headers() },
      )
    }

    if (url.pathname !== '/mcp') {
      return new Response(JSON.stringify({ error: 'not_found' }), { status: 404, headers: headers() })
    }

    if (!authorized(request)) {
      return new Response(JSON.stringify({ error: 'unauthorized' }), { status: 401, headers: headers() })
    }

    if (request.method === 'DELETE') return new Response(null, { status: 204, headers: headers() })
    if (request.method !== 'POST') {
      return new Response(JSON.stringify({ error: 'method_not_allowed' }), {
        status: 405,
        headers: headers({ allow: 'POST, DELETE' }),
      })
    }

    const { body, status } = await handleBody(await request.text())
    return new Response(body === '' ? null : body, { status, headers: headers() })
  }

  return {
    async start(): Promise<McpServerHandle> {
      const serve = (port: number): TjsServer => tjs.serve({ fetch: handleFetch, port, listenIp: '127.0.0.1' })

      let server: TjsServer
      try {
        server = serve(options.port)
      } catch {
        log(`port ${options.port} busy, picking a free one`)
        server = serve(0)
      }

      const base = `http://127.0.0.1:${server.port}`
      return {
        port: server.port,
        url: `${base}/mcp`,
        close: () => server.close(),
      }
    },
  }
}
