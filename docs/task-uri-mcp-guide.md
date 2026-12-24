# Task URI 解析与 MCP 使用指南

本文说明 Working Plane 对外暴露的两条接口：

1. **Task URI**：人类与文档引用任务卡的稳定链接（Markdown 友好）。
2. **MCP 服务**：Agent 读写任务卡的 JSON-RPC 接口（Streamable HTTP）。

两者的连接点是任务 id：URI 负责“指到某个任务”，MCP 负责“把这个任务读出来或改掉”。

---

## 1. Task URI

### 1.1 结构

```
workingplane://workspace/<workspaceId>/task/<taskId>
workingplane://workspace/<workspaceId>/task/<taskId>/<memo|submission|review>/<id>
```

| 段 | 含义 | 示例 |
| --- | --- | --- |
| `workingplane` | 协议名（`TASK_URI_SCHEME`） | — |
| `workspace` | 固定前缀，表示 URI 带工作区作用域 | — |
| `<workspaceId>` | 工作区 id，标识数据源 | `workspace-local` 或迁移后的 UUID |
| `task` | 固定前缀 | — |
| `<taskId>` | 任务 id（UUID 或 32 位 hex） | `5db947582decc33aeba55a44108ed774` |
| `memo` / `submission` / `review` | 可选的协作环节 | `memo` |
| `<id>` | 该环节记录的 id | `a1b2c3…` |

完整示例：

```
workingplane://workspace/workspace-local/task/5db947582decc33aeba55a44108ed774
workingplane://workspace/workspace-local/task/5db947582decc33aeba55a44108ed774/memo/a1b2c3d4e5f6
```

Markdown 形式：

```markdown
[Test domain problem](workingplane://workspace/workspace-local/task/5db947582decc33aeba55a44108ed774)
```

### 1.2 编码规则

生成时两段 id 都经过 `encodeURIComponent`，解析时经 `decodeURIComponent`：

```ts
`workingplane://workspace/${encodeURIComponent(workspaceId)}/task/${encodeURIComponent(id)}`
```

因此：

- 段内不会出现 `/`、`?`、`#`（这会让解析失败）。
- 单段包含特殊字符时以 `%xx` 形式出现，解析器返回**解码后**的值。
- URI 不支持 query / hash：`?`、`#` 会让正则匹配失败，`parseTaskUri` 返回 `null`。
- 本项目的 id 都是字母数字（UUID / hex），实际不会产生 `%xx`。

### 1.3 生成入口

相关实现：[taskLink.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/lib/taskLink.ts)

```ts
import { taskMarkdownLink, taskUri } from '@/lib/taskLink'

taskUri('workspace-local', '5db947582decc33aeba55a44108ed774')
// workingplane://workspace/workspace-local/task/5db947582decc33aeba55a44108ed774

taskMarkdownLink(task, 'workspace-local')
// [Test domain problem](workingplane://workspace/workspace-local/task/5db947…)
```

协作环节（备忘录 / 提交 / 评论）的 URI 由 `activityUri` 生成：

```ts
import { activityUri } from '@/domain/activity'

activityUri('workspace-local', taskId, 'memo', memoId)
// workingplane://workspace/workspace-local/task/<taskId>/memo/<memoId>
```

任务详情里每条备忘录、提交、评论与时间轴节点都带复制按钮，复制到的就是上面的环节 URI。

界面上三个复制入口：

| 入口 | 复制内容 | 实现 |
| --- | --- | --- |
| 任务行悬停按钮 | Markdown 链接 | [CopyTaskLink.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/CopyTaskLink.tsx) |
| 任务详情“任务链接”区 | 纯 URI、Markdown 链接各一个按钮 | [TaskDetail.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/TaskDetail.tsx) |
| 看板卡片 `…` 菜单 | Markdown 链接 | [ProjectPage.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/routes/ProjectPage.tsx) |

### 1.4 解析

```ts
parseTaskUri(uri: string): {
  workspaceId: string | null
  taskId: string
  activity: { kind: 'memo' | 'submission' | 'review'; id: string } | null
} | null
```

| 输入 | 返回 |
| --- | --- |
| `workingplane://workspace/workspace-local/task/5db947…` | `{ workspaceId: 'workspace-local', taskId: '5db947…', activity: null }` |
| `workingplane://workspace/workspace-local/task/5db947…/memo/a1b2c3` | `{ …, activity: { kind: 'memo', id: 'a1b2c3' } }` |
| `workingplane://task/9f1b1d6f…`（旧格式） | `{ workspaceId: null, taskId: '9f1b1d6f…', activity: null }` |
| `workingplane://workspace/workspace-local/task/`（缺 id） | `null` |
| `workingplane://workspace/a/task/b?x=1` | `null` |
| `https://example.com/task/abc` | `null` |

解析是纯字符串匹配：不会访问 store、不会校验任务是否存在，也不携带任何项目信息。

拿到解析结果后的推荐流程：

1. 若 `workspaceId !== selectWorkspaceId()`，说明链接指向别的工作区/设备的数据源，本机可能不存在该任务——应当提示，而不是用同 id 去猜。
2. 若 `workspaceId === null`（旧格式），按当前工作区处理。
3. 用 `taskId` 走 MCP `get_task`（见第 4 节）或前端路由。

### 1.5 为什么 URI 里没有 projectId

URI 只标识**资源本身**。`projectId` 是任务上可变的归属关系（用户可以随时把任务移到别的项目），如果把项目写进 URI：

- 任务移动后旧链接会指错项目；
- 同一个任务会出现多个“合法”URI，需要额外的规范化规则；
- 项目被删除时链接失效，但任务仍然存在。

因此解析链是：

```
URI → taskId → get_task → task.projectId → workspace.projects 中的项目实体
```

实测示例：`workingplane://workspace/workspace-local/task/5db947582decc33aeba55a44108ed774`
只含 `workspaceId` 与 `taskId`；调用 `get_task` 后得到 `projectId = 2f443681-92f9-4bb4-be49-c38e2bf6136f`。

> 注意：MCP 目前**没有**项目 / Area 工具，Agent 只能拿到 `projectId` 这个外键，拿不到项目名。项目名需要从界面或 `workspace` 状态读取。

### 1.6 已知限制

- `tinyjs.json` 注册的 URL scheme 是 `working-plane`，而任务 URI 使用 `workingplane`；两者尚未打通，点击链接不会唤起应用。
- 前端没有 `/tasks/<id>` 路由，URI 目前是“引用与交给 Agent”用的，不是可点击的深链。
- `workspaceId` 只是引用作用域，MCP 不校验它；任务 id 全局唯一，真正定位任务的只有 `taskId`。

---

## 2. MCP 服务

### 2.1 端点与协议

| 项 | 值 |
| --- | --- |
| 传输 | Streamable HTTP（JSON-RPC 2.0） |
| 端点 | `POST http://127.0.0.1:7317/mcp` |
| 健康检查 | `GET http://127.0.0.1:7317/health`（免鉴权） |
| 鉴权 | `Authorization: Bearer <token>`，也接受 `?token=<token>` |
| 协议版本 | `2025-06-18` |
| 服务器名 | `working-plane` |
| 监听地址 | `127.0.0.1`（仅本机） |
| 会话 | 响应头带固定 `mcp-session-id`；`DELETE /mcp` 返回 204 |

`GET /health` 返回：

```json
{
  "status": "ok",
  "name": "working-plane",
  "version": "0.1.0",
  "protocol": "2025-06-18",
  "tools": 8
}
```

### 2.2 获取 token 与客户端配置

后端启动时生成 token 并写入应用数据目录的 `mcp.json`（macOS 默认在
`~/Library/Application Support/com.workingplane.desktop/`）：

```json
{
  "name": "working-plane",
  "transport": "http",
  "url": "http://127.0.0.1:7317/mcp",
  "health": "http://127.0.0.1:7317/health",
  "authorization": "Bearer <token>",
  "token": "<token>",
  "updatedAt": "2026-12-23T09:00:00.000Z",
  "config": {
    "mcpServers": {
      "working-plane": {
        "type": "http",
        "url": "http://127.0.0.1:7317/mcp",
        "headers": { "Authorization": "Bearer <token>" }
      }
    }
  }
}
```

把 `config.mcpServers` 整段合并进客户端的 MCP 配置即可。端口被占用时服务器会改用随机端口，**以 `mcp.json` 里的 `url` 为准**。

### 2.3 JSON-RPC 交互示例

以下示例统一使用：

```bash
URL='http://127.0.0.1:7317/mcp'
TOKEN='<mcp.json 中的 token>'
```

初始化：

```bash
curl -s "$URL" \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"curl","version":"0.0.1"}}}'
```

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "protocolVersion": "2025-06-18",
    "capabilities": { "tools": {} },
    "serverInfo": { "name": "working-plane", "title": "Working Plane", "version": "0.1.0" },
    "instructions": "Working Plane 任务服务：用 list_tasks 读取任务，create_task/update_task/delete_task 写回。"
  }
}
```

随后发送通知（通知类消息返回 `202` 且无响应体）：

```bash
curl -s -o /dev/null -w '%{http_code}\n' "$URL" \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","method":"notifications/initialized"}'
```

工具发现：

```bash
curl -s "$URL" \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/list"}'
```

工具调用（读取任务）：

```bash
curl -s "$URL" \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"get_task","arguments":{"id":"5db947582decc33aeba55a44108ed774"}}}'
```

返回结构固定为「文本 + 结构化内容」：

```json
{
  "jsonrpc": "2.0",
  "id": 3,
  "result": {
    "content": [{ "type": "text", "text": "{ \"task\": { … } }" }],
    "structuredContent": {
      "task": {
        "id": "5db947582decc33aeba55a44108ed774",
        "title": "Test domain problem",
        "notes": "",
        "bucket": "inbox",
        "status": "open",
        "priority": "medium",
        "projectId": "2f443681-92f9-4bb4-be49-c38e2bf6136f",
        "dueDate": null,
        "tags": [],
        "createdAt": "2026-12-23T09:45:52.488Z",
        "completedAt": null
      }
    }
  }
}
```

### 2.4 工具清单

定义见 [mcp.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/backend/mcp.ts)。

#### `list_tasks`

| 参数 | 类型 | 说明 |
| --- | --- | --- |
| `status` | `open` \| `in_progress` \| `completed` | 任务状态 |
| `bucket` | `inbox` \| `today` \| `anytime` \| `someday` \| `pending` | 归属清单 |
| `view` | `inbox` \| `today` \| `upcoming` \| `anytime` \| `someday` \| `pending` \| `logbook` | 与侧栏一致的视图过滤 |

先按 `status`、`bucket` 过滤，再套用 `view` 规则；三个参数都可省略。

#### `get_task`

| 参数 | 必填 | 说明 |
| --- | --- | --- |
| `id` | 是 | 任务 id（URI 的最后一段） |

#### `create_task`

| 参数 | 必填 | 类型 / 取值 |
| --- | --- | --- |
| `title` | 是 | 1–140 字符 |
| `notes` | 否 | 字符串 |
| `bucket` | 否 | `inbox`（默认）/ `today` / `anytime` / `someday` / `pending` |
| `dueDate` | 否 | `yyyy-mm-dd` 或 `null` |
| `tags` | 否 | 字符串数组，最多 8 个，单个最多 24 字符 |
| `priority` | 否 | `high` / `medium`（默认）/ `low` |
| `projectId` | 否 | 项目 id 或 `null` |

新建任务的状态固定为 `open`，`createdAt` 由服务端写入。

#### `update_task`

| 参数 | 必填 | 说明 |
| --- | --- | --- |
| `id` | 是 | 任务 id |
| `title` | 否 | 新标题（不能为空） |
| `status` | 否 | `open` / `in_progress` / `completed`；切到 `completed` 时写入 `completedAt`，切回则清空 |
| `notes` / `bucket` / `priority` / `tags` | 否 | 同 `create_task` |
| `dueDate` / `projectId` | 否 | 传 `null` 表示清除 |

局部更新：未出现的字段保持不变。`update_task` 只强制校验“标题不能为空”，
标签数量、日期格式等规则在 `create_task` 阶段生效。

#### `delete_task`

| 参数 | 必填 | 说明 |
| --- | --- | --- |
| `id` | 是 | 任务 id；任务不存在也视为成功。同时清理该任务的协作记录与 Memo / Review 文件 |

#### `list_activity`

| 参数 | 必填 | 说明 |
| --- | --- | --- |
| `id` | 是 | 任务 id，返回该任务的 `memos` / `submissions` / `reviews`（只有摘要，不含正文） |

#### `record_submission`

| 参数 | 必填 | 类型 / 取值 |
| --- | --- | --- |
| `id` | 是 | 任务 id |
| `actorKind` | 否 | `agent`（默认）/ `human` |
| `actorName` | 否 | 提交人名称，默认 `Agent` / `Human` |
| `modelId` | 否 | 模型 id，例如 `claude-sonnet-4.5` |
| `hash` | 否 | 提交 hash |
| `machine` | 否 | 提交机器 |
| `note` | 否 | 一句话说明 |

时间由服务端写入；同一任务可多次调用，形成多轮提交记录。

#### `add_review`

| 参数 | 必填 | 类型 / 取值 |
| --- | --- | --- |
| `id` | 是 | 任务 id |
| `body` | 是 | 评论正文，支持 Markdown |
| `rating` | 否 | 1–5，默认 5 |
| `kind` | 否 | `short`（默认，内联）/ `detail`（正文写入 `Review/<id>.md`） |
| `actorKind` / `actorName` / `modelId` | 否 | 同 `record_submission` |

示例：

```bash
curl -s "$URL" \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":16,"method":"tools/call","params":{"name":"record_submission","arguments":{"id":"5db947…","modelId":"claude-sonnet-4.5","hash":"a1b2c3d","machine":"build-agent-01","note":"补全协作区"}}}'
```

> 协作记录的删除（`activity:delete`）只在页面提供，MCP 不开放删除工具，避免 Agent 误删证据链。
### 2.5 错误约定

- JSON-RPC 层：`-32700` 解析失败、`-32600` 非法请求、`-32601` 未知方法。
- HTTP 层：`401 unauthorized`、`404 not_found`、`405 method_not_allowed`。
- **工具层**：`tools/call` 执行失败不抛 JSON-RPC error，而是返回
  `result.isError = true`，错误文本（如 `任务不存在：<id>`、`缺少 id`、`任务标题不能为空`）放在 `content[0].text`。

---

## 3. 视图规则速查

`list_tasks` 的 `view` 与侧栏共用 [views.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/domain/views.ts)：

| 视图 | 命中条件 |
| --- | --- |
| `inbox` | `bucket = inbox`（日期不会把任务移出收件箱） |
| `today` | `bucket = today` 或 `dueDate <= 今天` |
| `upcoming` | `dueDate > 今天` |
| `anytime` | `bucket = anytime` |
| `someday` | `bucket = someday` |
| `pending` | `bucket = pending`（提出了但暂不执行，不进入其他活跃视图） |
| `logbook` | `status = completed` |

除 `logbook` 外，已完成任务不会出现在任何视图里。

排序规则：进行中 → 待办 → 已完成；未完成按到期日升序（无日期靠后），再按创建时间降序；已完成按 `completedAt` 降序。

---

## 4. 端到端用例

### 用例 1：从 Markdown 链接读取任务并定位项目

**目标**：文档里粘贴了 `[Test domain problem](workingplane://workspace/workspace-local/task/5db947582decc33aeba55a44108ed774)`，需要把任务内容与所属项目还原出来。

```bash
URI='workingplane://workspace/workspace-local/task/5db947582decc33aeba55a44108ed774'

# id 段经过 encodeURIComponent；本项目 id 为字母数字，可直接使用
TASK_ID="${URI##*/task/}"
WORKSPACE_ID="${URI#workingplane://workspace/}"
WORKSPACE_ID="${WORKSPACE_ID%%/task/*}"

curl -s "$URL" \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d "{\"jsonrpc\":\"2.0\",\"id\":10,\"method\":\"tools/call\",\"params\":{\"name\":\"get_task\",\"arguments\":{\"id\":\"$TASK_ID\"}}}"
```

得到 `workspaceId = workspace-local`、`taskId = 5db947…`、`projectId = 2f443681-92f9-4bb4-be49-c38e2bf6136f`。
项目名需要到项目主页（或 `workspace` 状态）按 `projectId` 查；MCP 不提供项目工具。

### 用例 2：Agent 修改优先级（已实测）

**目标**：把上一步的任务优先级改为高。

```bash
curl -s "$URL" \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":11,"method":"tools/call","params":{"name":"update_task","arguments":{"id":"5db947582decc33aeba55a44108ed774","priority":"high"}}}'
```

期望：返回的 `structuredContent.task.priority` 为 `high`；桌面端 `.agentworkingplane/tasks.json` 与界面同时更新
（页面与 MCP 共用 `backend/tasks.ts` 的同一写入队列，不会互相覆盖）。

### 用例 3：创建任务并挂到项目，再移到进行中

```bash
curl -s "$URL" \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":12,"method":"tools/call","params":{"name":"create_task","arguments":{"title":"补齐 MCP 项目工具","bucket":"anytime","priority":"medium","tags":["agent","mcp"],"projectId":"2f443681-92f9-4bb4-be49-c38e2bf6136f"}}}'
```

从返回中取出新任务 `id`，再更新状态：

```bash
curl -s "$URL" \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":13,"method":"tools/call","params":{"name":"update_task","arguments":{"id":"<新任务 id>","status":"in_progress"}}}'
```

### 用例 4：按视图巡检并清理

```bash
# 今天该做的（含逾期）
curl -s "$URL" -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":14,"method":"tools/call","params":{"name":"list_tasks","arguments":{"view":"today"}}}'

# 已完成但想归档查看
curl -s "$URL" -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":15,"method":"tools/call","params":{"name":"list_tasks","arguments":{"view":"logbook"}}}'
```

---

## 5. 数据源与限制

| 项 | 桌面端（TinyJS） | 浏览器预览 |
| --- | --- | --- |
| 任务 | `<workspace>/.agentworkingplane/tasks.json` | `localStorage` `working-plane.tasks.v1` |
| 协作记录 | 同目录 `task-activity.json` + `Memo/`、`Review/` | `localStorage` `working-plane.task-activity.v1` |
| 研究报告 | 同目录 `research.json` + `Research/` | 仅桌面端 |
| 上下文地图 | 同目录 `context-map.json` | 仅桌面端 |
| 工作区 | `localStorage` `working-plane.workspace.v1` | 同左 |
| 工作区根目录 | 应用数据目录 `workspace.json` 指针 | 无 |

- **MCP 只读写桌面后端的工作区文件**，浏览器里的任务数据不会出现在 MCP 中。
- 数据布局见 [storage-design.md](storage-design.md)。
- `workspaceId` 首次加载时自动生成并落盘；旧快照会补 UUID，种子工作区固定为 `workspace-local`。
- 当前缺口：
  - 没有 `resolve_task_uri` 工具（Agent 必须自己拆 URI 字符串）。
  - 没有项目 / Area 工具，`projectId` 只能作为外键传递。
  - MCP 只能写提交与评论，不能删除协作记录（删除仅在页面提供）。
  - 没有 `read_context_map` 工具，Agent 需按文件路径读取 `context-map.json`。
  - `workingplane://` 未注册为系统协议，也没有 `/tasks/<id>` 路由。
