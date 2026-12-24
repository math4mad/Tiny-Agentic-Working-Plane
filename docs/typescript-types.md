# Tiny-Agentic-Working-Plane · TypeScript 类型文档

> 依据：Jira 项目 `TAWP` 摘要页（Safari 查看）与仓库当前源码（`src/`、`backend/`）。
> Jira 界面当前可见：1 个工作项 `TAWP-1 退回Redux管理`（任务 / 待办 / Medium / 未分配 / 报告人 lunar cheung，暂无描述与评论）。
> 自动生成的 TypeDoc API 参考位于 `docs/api/`。

## 1. 分层总览

| 层 | 目录 | 作用 | 核心类型 |
| --- | --- | --- | --- |
| 领域层 | `src/domain` | 纯函数规则：任务、日期、视图、校验、快速添加 | `Task` `TaskDraft` `TaskPatch` `ViewId` `IsoDate` |
| 状态层 | `src/store` | Redux 承载任务实体与界面偏好；Saga 负责读写副作用 | `TodoState` `TodoAction` `UiState` `RootState` |
| API 契约 | `src/api` + `src/shared` | `todoSaga` 调用的任务 API 与前后端共享形状 | `TASK_API` `TaskListQuery` `McpStatus` |
| 路由层 | `src/router.tsx` | TanStack Router：`/$view?task=<id>` | `ViewSearch` |
| 共享契约 | `src/shared/taskApi.ts` | 页面 ↔ 后端 ↔ MCP 共用 API 形状 | `TASK_API` `TaskListQuery` `McpStatus` |
| 页面桥接 | `src/types/tiny.d.ts` + `src/lib/backend.ts` | TinyJS 桌面端调用后端；浏览器回退 localStorage | `TinyApiBridge` |
| 本地模拟后端 | `src/server/taskStore.ts` | 浏览器 localStorage 版任务存储 | 使用领域类型 |
| 组件层 | `src/components` | UI 展示与交互 | `TaskRowProps` `TaskListProps` `TaskDetailProps` |
| 桌面后端 | `backend/*` | txiki.js 文件存储 + MCP 服务 | `TinyApp` `McpServerOptions` `McpStatus` |

## 2. 领域层类型（`src/domain`）

### 2.1 日期（`domain/date.ts`）

```ts
/** ISO 日历日期（yyyy-mm-dd），不带时间与时区。 */
export type IsoDate = string

/** 日期解析失败时的可读错误信息。 */
export type DateParseError = string
```

相关函数签名：

```ts
export function toIsoDate(date: Date): IsoDate
export function fromIsoDate(iso: IsoDate): Date
export function todayIso(now?: Date): IsoDate
export function addDays(iso: IsoDate, days: number): IsoDate
export function isIsoDate(value: string): boolean
export function compareIso(a: IsoDate, b: IsoDate): number
export function parseDueDate(input: string, now?: Date): E.Either<DateParseError, IsoDate | null>
export function formatDueDate(iso: IsoDate, now?: Date): string
```

`parseDueDate` 支持：`今天`/`明天`/`后天`、`周一`~`周日`、`下周一`/`下下周五`、`3 天后`、`2026-01-31`、`1/31`、`1月31日` 及对应英文写法；空字符串返回 `null`。

### 2.2 任务（`domain/task.ts`）

```ts
/** 任务标识（服务端/本地生成的 UUID）。 */
export type TaskId = string

/** 生命周期状态：待办、进行中或已完成。 */
export type TaskStatus = 'open' | 'in_progress' | 'completed'

/** 归属清单：收件箱 / 今天 / 随时 / 某天 / Pending 暂缓。 */
export type TaskBucket = 'inbox' | 'today' | 'anytime' | 'someday' | 'pending'

/** 任务优先级。 */
export const TASK_PRIORITIES = ['high', 'medium', 'low'] as const
export type TaskPriority = (typeof TASK_PRIORITIES)[number]

/** 任务卡（Task Card）。 */
export interface Task {
  id: TaskId
  title: string
  notes: string
  bucket: TaskBucket
  status: TaskStatus
  priority: TaskPriority
  projectId: string | null
  dueDate: IsoDate | null
  tags: string[]
  createdAt: string        // ISO datetime
  completedAt: string | null // ISO datetime
}

/** 新建任务草稿；title 必填，其余可选。 */
export interface TaskDraft {
  title: string
  notes?: string
  bucket?: TaskBucket
  priority?: TaskPriority
  projectId?: string | null
  dueDate?: IsoDate | null
  tags?: string[]
}

/** 局部更新字段；未出现的字段保持不变。 */
export interface TaskPatch {
  title?: string
  notes?: string
  bucket?: TaskBucket
  status?: TaskStatus
  priority?: TaskPriority
  projectId?: string | null
  dueDate?: IsoDate | null
  tags?: string[]
}
```

约束与不变量：

- `makeTask` 是唯一创建完整 `Task` 的工厂：`status` 初始为 `'open'`，`priority` 默认 `'medium'`，`projectId` 默认 `null`，`bucket` 默认 `'inbox'`，`notes` 默认 `''`，`dueDate` 默认 `null`，`completedAt` 默认 `null`，`createdAt` 为当前时间 `toISOString()`。
- `normalizeTask` 兼容旧持久化数据：缺失或非法 `priority` 回退为 `medium`，缺失 `projectId` 回退为 `null`。
- `applyTaskPatch` 会丢弃 `undefined` 字段；仅当 `status` 发生变化时同步 `completedAt`：
  - 变为 `completed` → `completedAt = now.toISOString()`
  - 变为 `open` / `in_progress` → `completedAt = null`
- `sortTasks` 顺序：进行中 → 待办 → 已完成；未完成按到期日升序（`null` 靠后）→ 同到期日按 `createdAt` 降序；已完成按 `completedAt` 降序。
- `isOverdue(task, now?)`：`status !== 'completed' && bucket !== 'pending' && dueDate !== null && dueDate < today`。

### 2.3 视图（`domain/views.ts`）

```ts
/** 侧栏七个视图标识，同时作为 URL 路径参数。 */
export type ViewId = 'inbox' | 'today' | 'upcoming' | 'anytime' | 'someday' | 'pending' | 'logbook'

export const VIEW_IDS = ['inbox', 'today', 'upcoming', 'anytime', 'someday', 'pending', 'logbook'] as const

/** 单个视图展示元数据。 */
export interface ViewMeta {
  id: ViewId
  label: string
  description: string
}

/** 全部视图文案。 */
export const VIEW_META: Record<ViewId, ViewMeta>

/** 「计划」视图中的日期分组。 */
export interface TaskDateGroup {
  date: IsoDate | null
  tasks: Task[]
}
```

视图归类规则（`matchesView(task, view, today)`）：

| 视图 | 匹配条件 |
| --- | --- |
| `logbook` | `status === 'completed'` |
| `inbox` | 未完成且 `bucket === 'inbox'` |
| `today` | 未完成且（`bucket === 'today'` 或 `dueDate <= today`） |
| `upcoming` | 未完成且 `dueDate > today` |
| `anytime` | 未完成且 `bucket === 'anytime'` |
| `someday` | 未完成且 `bucket === 'someday'` |
| `pending` | 未完成且 `bucket === 'pending'`（不出现在其他活跃视图） |

其他函数签名：

```ts
export function isViewId(value: string): value is ViewId
export function matchesView(task: Task, view: ViewId, today: IsoDate): boolean
export function tasksForView(tasks: readonly Task[], view: ViewId, today: IsoDate): Task[]
export function viewCounts(tasks: readonly Task[], today: IsoDate): Record<ViewId, number>
export function groupTasksByDueDate(tasks: readonly Task[]): TaskDateGroup[]
```

### 2.4 校验（`domain/validation.ts`）

```ts
/** 可能校验失败的字段名。 */
export type TaskField = 'title' | 'notes' | 'dueDate' | 'tags'

/** 单条校验错误。 */
export interface ValidationError {
  field: TaskField
  message: string
}

/** 校验通过后的规范化草稿。 */
export interface NormalizedTaskDraft {
  title: string
  notes: string
  bucket: TaskBucket
  dueDate: IsoDate | null
  tags: string[]
}

export const MAX_TAGS = 8
export const MAX_TAG_LENGTH = 24
```

校验规则：

- `title.trim()` 后不能为空，且长度 ≤ 140。
- `dueDate !== null` 时必须满足 `isIsoDate`。
- 标签数量 ≤ `MAX_TAGS`，单个标签长度 ≤ `MAX_TAG_LENGTH`。
- 错误一次性收集，返回 `Either<NonEmptyArray<ValidationError>, NormalizedTaskDraft>`。

函数签名：

```ts
export function parseTags(input: string): string[]
export function validateTaskDraft(
  draft: TaskDraft,
): E.Either<NEA.NonEmptyArray<ValidationError>, NormalizedTaskDraft>
export function firstErrorMessage(
  result: E.Either<NEA.NonEmptyArray<ValidationError>, unknown>,
): string | null
```

### 2.5 快速添加（`domain/quickAdd.ts`）

```ts
/** 快速添加解析结果：标题 + 可选到期日。 */
export interface QuickAddResult {
  title: string
  dueDate: IsoDate | null
}

export function parseQuickAdd(input: string, now?: Date): QuickAddResult
```

从「标题 + 尾部日期」中拆出日期；尾部日期不可识别时整段作为标题。

### 2.6 工作区（`domain/workspace.ts`）

```ts
/** Area 标识。 */
export type AreaId = string

/** 项目标识。 */
export type ProjectId = string

/** 项目分组：聚合同类项目。 */
export interface Area {
  id: AreaId
  name: string
  createdAt: string
}

/** 项目：任务卡的归属容器，拥有主页与看板。 */
export interface Project {
  id: ProjectId
  name: string
  areaId: AreaId | null
  description: string
  createdAt: string
}

/** 工作区状态。 */
export interface WorkspaceState {
  workspaceId: string  // 用于 Task URI 的数据源作用域
  areas: Area[]
  projects: Project[]
}

/** 项目主页摘要指标。 */
export interface ProjectSummary {
  total: number
  todo: number
  inProgress: number
  done: number
  overdue: number
  highPriority: number
  tags: Array<{ tag: string; count: number }>
}

export function tasksForProject(tasks: readonly Task[], projectId: ProjectId): Task[]
export function groupTasksByStatus(tasks: readonly Task[]): Record<TaskStatus, Task[]>
export function summarizeProject(tasks: readonly Task[], now?: Date): ProjectSummary
```

### 2.7 任务链接（`lib/taskLink.ts`）

```ts
/** 自定义协议名。 */
export const TASK_URI_SCHEME = 'workingplane'

/** 带工作区段的稳定 URI：workingplane://workspace/<workspaceId>/task/<id>。 */
export function taskUri(workspaceId: string, id: string): string

/** Markdown 链接：[标题](workingplane://workspace/<workspaceId>/task/<id>)。 */
export function taskMarkdownLink(task: Task, workspaceId: string): string

/** 解析新/旧格式；旧格式的 workspaceId 为 null。 */
export function parseTaskUri(uri: string): { workspaceId: string | null; taskId: string } | null

/** 复制文本；Clipboard API 不可用时回退到隐藏 textarea。 */
export function copyToClipboard(text: string): Promise<boolean>
```

`CopyTaskLink` 组件（`components/CopyTaskLink.tsx`）需要传入 `workspaceId`，在任务行悬停时显示，复制 Markdown 链接并短暂切换为完成图标。

## 3. 共享 API 契约（`src/shared/taskApi.ts`）

```ts
/** 后端 API 方法名常量。 */
export const TASK_API = {
  list: 'tasks:list',
  create: 'tasks:create',
  update: 'tasks:update',
  remove: 'tasks:delete',
  mcpStatus: 'mcp:status',
} as const

/** 列出任务时的可选过滤条件。 */
export interface TaskListQuery {
  status?: TaskStatus
  bucket?: TaskBucket
  view?: ViewId
  today?: IsoDate
}

export interface TaskListResult { tasks: Task[] }
export interface TaskCreateInput { draft: TaskDraft }
export interface TaskUpdateInput { id: TaskId; patch: TaskPatch }
export interface TaskDeleteInput { id: TaskId }
export interface TaskMutationResult { task: Task }
export interface TaskDeleteResult { ok: true }

/** MCP 工具规模摘要。 */
export interface McpToolSummary { total: number }

/** `mcp:status` 的返回；`token` 仅暴露给本机页面。 */
export interface McpStatus {
  enabled: boolean
  running: boolean
  port: number
  url: string | null
  token: string
  calls: number
  lastCallAt: string | null
  error: string | null
  tools: McpToolSummary
  /** 机器本地描述文件路径（mcp.json）。 */
  descriptor: string | null
  /** 可直接粘进 MCP 客户端配置的片段。 */
  config: unknown
}
```

## 4. 状态管理类型

### 4.1 Redux 状态（`src/store`）

```ts
/** 主题偏好：跟随系统 / 亮色 / 暗色。 */
export type ThemePreference = 'system' | 'light' | 'dark'

/** 界面文字档位；只影响字号令牌。 */
export type TextScale = 'default' | 'large'

/** Redux `ui` 切片形状。 */
export interface UiState {
  theme: ThemePreference
  textScale: TextScale
}

/** 任务集合的加载状态。 */
export type TodoLoadStatus = 'idle' | 'loading' | 'ready' | 'error'

/** 归一化后的任务实体表。 */
export interface TaskEntities {
  byId: Record<TaskId, Task>
  ids: TaskId[]
  revision: number
}

/** 同步状态：由 Saga 维护，界面只读。 */
export interface TodoSyncState {
  status: TodoLoadStatus
  pendingWrites: number
  lastSyncedAt: string | null
  error: string | null
}

/** Redux `todo` 切片形状；任务数据的单一真相。 */
export interface TodoState {
  entities: TaskEntities
  sync: TodoSyncState
}

/** 全局根状态还包含 `workspace`（Area/Project，本地持久化）。 */
export type RootState = ReturnType<typeof store.getState>
export type AppDispatch = typeof store.dispatch
export type AppStore = typeof store
```

边界约定：任务实体与界面偏好都在 Redux 中；Area/Project 由 `workspaceSlice` 管理并写入 `working-plane.workspace.v1`；`src/api/tasks.ts` 只由 `todoSaga` 调用，组件不直接访问网络层。
界面持久化键仍为 `working-plane.theme`、`working-plane.text-scale`。

### 4.2 Redux 动作与选择器（`src/store`）

```ts
// 请求动作（prepare 内部生成 requestId）
todoActions.loadRequested()
todoActions.createRequested(draft: TaskDraft)
todoActions.updateRequested(input: { id: TaskId; patch: TaskPatch })
todoActions.deleteRequested(id: TaskId)

// 结果动作（由 todoSaga 派发）
todoActions.loadSucceeded(tasks: Task[])
todoActions.loadFailed(message: string)
todoActions.writeSucceeded(payload: { requestId: string; task: Task })
todoActions.deleteSucceeded(payload: { requestId: string; id: TaskId })
todoActions.writeFailed(payload: { requestId: string; message: string })
todoActions.errorCleared()

// 选择器（selectAllTasks 使用 reselect 缓存）
selectAllTasks(state: RootState): Task[]
selectSync(state: RootState): TodoSyncState

// 工作区（workspaceSlice）
workspaceActions.areaAdded({ id, name })
workspaceActions.projectAdded({ id, name, areaId, description })
selectAreas(state: RootState): Area[]
selectProjects(state: RootState): Project[]
```

Saga 约定：`loadRequested` 使用 `takeLatest` 合并 StrictMode 重复请求；
`createRequested` / `updateRequested` / `deleteRequested` 使用 `takeEvery` 逐条落盘。

### 4.3 路由（`src/router.tsx`）

```ts
/** `/$view` 路由允许的搜索参数。 */
export interface ViewSearch {
  task?: string
}
```

路由约定：

- `/` → 重定向到 `/$view`（`view = today`）。
- `/$view` → 智能视图；`?task=<id>` 表示右侧详情面板打开的任务。
- `/projects/$projectId` → 项目主页（摘要指标 + 看板），同样支持 `?task=<id>`。
- 未知视图回落到 `inbox`。

## 5. 页面桥接与本地模拟（`src/types`、`src/lib`、`src/server`）

```ts
/** 页面侧可用的 TinyJS 原生桥（仅声明用到的成员）。 */
export interface TinyApiBridge {
  call<T>(method: string, params?: unknown): Promise<T>
}

declare global {
  interface Window {
    tiny?: {
      api: TinyApiBridge
    }
  }
}

export const hasDesktopBackend: boolean
export function callBackend<T>(method: string, params?: unknown): Promise<T | null>
```

MCP 状态 API（`src/api/mcp.ts`）：

```ts
/** 当前环境是否提供 MCP 状态（仅 TinyJS 桌面端为 true）。 */
export const canReadMcpStatus: boolean

/** 读取 `mcp:status`；浏览器预览返回 null。 */
export function fetchMcpStatus(): Promise<McpStatus | null>
```

`callBackend` 在桌面端调用 `window.tiny.api.call`，普通浏览器返回 `null` 并回退到 `src/server/taskStore.ts` 的 localStorage 实现（存储键 `working-plane.tasks.v1`，模拟 120ms 延迟，首次启动写入 4 条示例任务）。

## 6. 组件 Props 类型（`src/components`）

```ts
/** 快速添加组件属性。 */
export function QuickAdd(props: { view?: ViewId; projectId?: string | null }): JSX.Element

/** 任务行属性。 */
export interface TaskRowProps {
  task: Task
  selected: boolean
  onSelect: (id: string) => void
  onToggle: (task: Task, completed: boolean) => void
}

/** 任务列表属性。 */
export interface TaskListProps {
  view: ViewId
  tasks: Task[]
  selectedTaskId?: string
  onSelect: (id: string) => void
}

/** 任务详情面板属性。 */
export interface TaskDetailProps {
  task: Task
  onClose: () => void
}

/** 侧栏 Agent/MCP 连接状态面板（无 props）。 */
export function AgentStatus(): JSX.Element
```

## 7. 桌面后端类型（`backend/`）

### 7.1 运行时声明（`backend/tiny.d.ts`）

```ts
declare interface TinyPaths {
  data: string
  home: string
  cache: string
}

declare interface TinyAppInfo {
  version: string
}

declare interface TinyApp {
  paths(): Promise<TinyPaths>
  info(): Promise<TinyAppInfo>
  store: {
    get(key: string): Promise<unknown>
    set(key: string, value: unknown): Promise<void>
  }
  push(channel: string, payload?: unknown): void
}

declare type TinyApiHandler = (payload: any, app: TinyApp) => unknown | Promise<unknown>

declare interface TjsServer {
  port: number
  close(): Promise<void>
}

declare interface TjsServeOptions {
  fetch: (request: Request) => Response | Promise<Response>
  port: number
  listenIp?: string
}

declare const tjs: {
  makeDir(path: string, options?: { recursive?: boolean }): Promise<void>
  readFile(path: string): Promise<Uint8Array>
  writeFile(path: string, data: string | Uint8Array): Promise<void>
  stat(path: string): Promise<{ size: number; isDirectory: boolean }>
  remove(path: string, options?: { force?: boolean; recursive?: boolean }): Promise<void>
  rename(from: string, to: string): Promise<void>
  serve(options: TjsServeOptions): TjsServer
}
```

### 7.2 MCP 服务（`backend/mcp.ts`）

```ts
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
```

内部协议类型（未导出）：

```ts
interface McpTool {
  name: string
  description: string
  inputSchema: Json
}

interface RpcRequest {
  jsonrpc: '2.0'
  id?: string | number | null
  method: string
  params?: Json
}
```

暴露的 MCP 工具：`list_tasks`、`get_task`、`create_task`、`update_task`、`delete_task`。
协议版本常量 `PROTOCOL_VERSION = '2025-06-18'`，服务名 `SERVER_NAME = 'working-plane'`；默认端口 `7317`（占用时随机端口）。

### 7.3 后端服务函数

```ts
// backend/tasks.ts
export function listTasks(query?: TaskListQuery): Promise<Task[]>
export function getTask(id: TaskId): Promise<Task | null>
export function createTask(draft: TaskDraft): Promise<Task>
export function updateTask(id: TaskId, patch: TaskPatch): Promise<Task>
export function deleteTask(id: TaskId): Promise<void>

// backend/storage.ts
export function initStorage(app: TinyApp): Promise<void>
export function storagePaths(): { dataDir: string; tasksFile: string }
export function readTasks(): Promise<Task[]>
export function enqueue<T>(operation: () => Promise<T>): Promise<T>
export function writeTasks(tasks: Task[]): Promise<void>

// backend/mcpService.ts
export function startMcp(app: TinyApp): Promise<void>
export function stopMcp(): Promise<void>
export function initMcp(app: TinyApp): Promise<void>
export function mcpStatus(): McpStatus

// backend/api.ts
export const api: Record<string, TinyApiHandler>
```

## 8. 写回链路（类型流）

```text
组件 / TaskRow / TaskDetail / QuickAdd
  → dispatch todoActions.createRequested / updateRequested / deleteRequested
    → src/store/todoSaga.ts
      → src/api/tasks.ts (TaskDraft / TaskPatch / TaskId)
        ├─ 桌面端：callBackend(TASK_API.*) → backend/api.ts → backend/tasks.ts → backend/storage.ts (tasks.json)
        └─ 浏览器：src/server/taskStore.ts (localStorage)
          → 领域规则：validateTaskDraft / makeTask / applyTaskPatch / sortTasks
            → writeSucceeded / deleteSucceeded / writeFailed
              → todoSlice.entities → 选择器重渲染
```

MCP Agent 与页面共享同一后端读写入口（`backend/tasks.ts`）与同一份 `tasks.json`，写操作经 `enqueue` 串行化，避免页面与 Agent 互相覆盖。
