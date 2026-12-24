# Task Card detail enhance 第一轮taskdetail 加强

Task Card 作为任务管理软件的最小单元，要承载 意图-实现-反馈的所有环节。 每个环节以URI形式呈现

参考图片 ![task-card-detail](/Users/mac/Downloads/snap-temp/taskcard-detail.png)

## append 区域

1.  备忘录区域： 添加内容较多的上下文资料， 多条。 使用tanstack 的MD 模块 内置编辑和渲染模式 文件以Memo文件夹内保存， 本区域只显示标题或者一句话摘要， 详情加载使用URI 方法
2.  提交信息区域：每个task 完成的情况， 需要执行者回填对应信息， 预设为Agent（emoji 符号🤖） ，需要标注模型id, 可选为Human (Emoji符号👨‍💻），提交机器， 再补充草图没有部分：提交时间
    内容压缩到一条内， hover可展示详细情况。需要支持多轮提交
3.  评论区域，多轮评论， 提交者自己打分， 评审反馈（包括人类和agent评审）， 评论分 1简短评论：几句话评论。 2详细评论，较长的评论， 评论内容处理与备忘录区域处理一样 使用tanstack 内置编辑器+URI 加载， 文件存储至 Review 文件夹

4.  时间轴 显示各个环节的时间顺序轴

---

## 执行记录

### 数据模型与存储

新增 [activity.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/domain/activity.ts)：

| 类型 | 字段 |
| --- | --- |
| `Actor` | `kind: agent \| human`、`name`、`modelId`（Human 为 `null`） |
| `Memo` | `id`、`taskId`、`title`、`summary`、`actor`、`createdAt`、`updatedAt` |
| `Submission` | `id`、`taskId`、`actor`、`hash`、`machine`、`note`、`createdAt` |
| `Review` | `id`、`taskId`、`actor`、`rating`(1–5)、`kind: short \| detail`、`summary`、`createdAt` |
| `TaskActivity` | `memos`、`submissions`、`reviews` |

桌面端（[backend/activity.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/backend/activity.ts)）：

```
<data>/task-activity.json   元数据索引（标题 / 摘要 / 参与者 / 时间）
<data>/Memo/<id>.md         备忘录正文
<data>/Review/<id>.md       详细评论正文
```

- 写操作串行执行（`enqueue`），与任务写入同样的防覆盖策略。
- 索引读取带形状校验，文件损坏时降级为空集合。
- 简短评论正文内联在索引里，只有详细评论落文件；列表接口只返回摘要，不返回正文。
- 浏览器预览由 [activityStore.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/server/activityStore.ts) 用 `working-plane.task-activity.v1` 模拟同一套语义。

### API 与状态

- 契约：[activityApi.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/shared/activityApi.ts)，7 个方法：
  `activity:list`、`memo:create`、`memo:update`、`memo:read`、`submission:create`、`review:create`、`review:read`。
- 宿主机处理器：[backend/api.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/backend/api.ts)，启动时由 `initActivity` 创建 `Memo/`、`Review/` 与索引文件。
- 客户端契约层：[src/api/activity.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/api/activity.ts)，桌面端走 `callBackend`，浏览器回退本地存储。
- Redux：`activity` 切片按 `taskId` 缓存记录，`activitySaga` 负责 load / 四种写操作；组件只 dispatch `*Requested`。

### URI

扩展 [taskLink.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/lib/taskLink.ts)：

```
workingplane://workspace/<workspaceId>/task/<taskId>/memo/<memoId>
workingplane://workspace/<workspaceId>/task/<taskId>/submission/<id>
workingplane://workspace/<workspaceId>/task/<taskId>/review/<id>
```

- `parseTaskUri` 返回值新增 `activity: { kind, id } | null`，新格式优先、旧格式兼容。
- 每条记录与时间轴节点都提供复制 URI 按钮；正文弹层按 id 拉取，等价于「用 URI 加载详情」。
- 同步更新 [task-uri-mcp-guide.md](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/docs/task-uri-mcp-guide.md) 的 URI 结构、解析表与限制说明。

### 界面

任务详情面板加宽到 420px，新增 [TaskActivityPanel.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/activity/TaskActivityPanel.tsx)：

| 区域 | 表现 |
| --- | --- |
| Memo 备忘录 | 虚线「+ 添加备忘录」；每行标题 + 一句话摘要 + 更新时间 + 铅笔编辑；点击标题打开正文 |
| 提交信息 | 压缩为一行：🤖/👨‍💻 + 名称 · 模型 id + hash + 时间；悬停展开机器与说明；支持多轮 |
| 评论 | 头像 emoji + 名称 + 星级 + 简短/详细标记 + 摘要；详细评论显示「查看全文」 |
| 时间轴 | 创建 → 备忘录 → 提交 → 评论 → 完成，按时间升序，彩色节点 |

弹层：

- [MemoDialog](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/activity/MemoDialog.tsx)：标题 + Markdown 编辑器；编辑时按 id 读取正文。
- [SubmissionDialog](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/activity/SubmissionDialog.tsx)：Agent/Human 切换、模型 id、hash、机器（默认取 `navigator.platform`）、说明；时间由服务端写入。
- [ReviewDialog](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/activity/ReviewDialog.tsx)：1–5 星、简短/详细切换、Actor 切换；详细评论使用 Markdown 编辑器。
- [BodyDialog](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/activity/BodyDialog.tsx)：按 URI 拉取正文并渲染，支持复制 URI。

关于「tanstack 的 MD 模块」：TanStack 目前没有官方 Markdown 包（Router / Query / Table / Form / Virtual / Store / DB / Start 均无 MD 模块），因此用本地 [MarkdownView](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/MarkdownView.tsx) + [MarkdownEditor](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/MarkdownEditor.tsx) 实现编辑 / 预览双模式，零新增依赖。若后续确定具体包（如 `react-markdown`），只需替换渲染器，数据与 URI 不变。

### 过程中修复的两个问题

1. **弹层被 ScrollArea 裁剪**：任务详情在 Radix ScrollArea 内，`position: fixed` 与可访问树都受限；`Modal` 改为 `createPortal(document.body)` 后，弹层层级与表单可访问性恢复正常。
2. **长 URI 撑宽面板**：Radix ScrollArea 的内层是 `display: table`，任何 `nowrap` 文本都会把宽度顶到 min-content。给 Viewport 加 `[&>div]:block!` 从根上修复，之前详情字段值被挤出可视区的问题一并解决。

### 验证

- `pnpm typecheck`、`pnpm build`：通过。
- `pnpm smoke:backend`：新增 10 项断言，全部通过：
  - `activity:*` 处理器全部注册；
  - 备忘录正文写入 `Memo/<id>.md`、读取、更新摘要；
  - 提交记录保留 `modelId`；
  - 详细评论写入 `Review/<id>.md` 并可读回；
  - `activity:list` 汇总三类记录且不返回正文。
- 浏览器端到端（`http://127.0.0.1:5173`）：
  - 添加备忘录（Markdown 标题 / 列表 / 行内代码 / 链接）→ 列表显示标题与摘要，时间轴出现「备忘录」节点；
  - 点击标题打开正文，渲染正确，URI 单行截断；
  - 记录提交（Claude Opus · claude-opus-4.5、hash `a1b2c3d`、机器 `build-agent-01`）→ 单行展示，时间轴出现「提交」节点；
  - 新增 5 分简短评论、4 分 Agent 详细评论 → 两种卡片与「查看全文」正常；
  - 深色模式下四个区域、星级、时间轴节点均可读。
- 验证用的本地记录已清理，未写入仓库。

### 限制 / 下一步

- 备忘录可编辑；评论与提交只支持删除，暂不支持编辑。
- 时间轴只合并现有字段；状态变更、优先级调整等事件尚未记录。
- 协作记录的删除只在页面提供，MCP 不开放删除工具。

---

## 第二轮补完（MCP 协作工具 + 记录删除）

### MCP 新增三个工具

定义在 [backend/mcp.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/backend/mcp.ts)，工具总数 5 → 8：

| 工具 | 作用 | 关键参数 |
| --- | --- | --- |
| `list_activity` | 读取任务的三类协作记录（只有摘要） | `id` |
| `record_submission` | 回填一次提交，支持多轮 | `id`、`actorKind`、`actorName`、`modelId`、`hash`、`machine`、`note` |
| `add_review` | 新增评论，支持简短 / 详细 | `id`、`body`、`rating`、`kind`、`actor*` |

- 提交人缺省为 Agent；`kind=detail` 时正文照常写入 `Review/<id>.md`。
- `initialize` 的 instructions 同步说明协作工具。
- 有意不提供删除工具：删除只在页面开放，避免 Agent 误删证据链。

### 删除记录与任务联动

- 新增 `activity:delete`（`{ kind, id }`）：
  - 删除备忘录 / 评论时同时移除 `Memo/<id>.md`、`Review/<id>.md`；
  - 提交记录只删索引项。
- 任务删除 `tasks:delete` 会调用 `deleteActivityForTask`，清理该任务的全部索引项与正文文件。
- 前端：三条链路都加了低对比删除按钮 + 二次确认弹层；Redux 增加 `deleteRequested` / `activityDeleted`，Saga 调用 `api.removeActivity`。
- 顺带修复：删除与复制 URI 按钮原先 `opacity-0` 只在悬停显示，会被可访问树过滤；改为常显低对比样式。

### 验证

- `pnpm typecheck`、`pnpm build`：通过。
- `pnpm smoke:backend`：新增 10 项断言，全部通过，覆盖：
  - 工具总数 8、`tools/list` 返回 8；
  - `list_activity` 返回三类记录；
  - `record_submission` 保存 hash 与模型 id；
  - `add_review` 的详细评论落文件；
  - 删除备忘录 / 评论后正文文件消失；
  - 删除任务后协作记录全部清空。
- 浏览器端到端：新增备忘录 → 删除按钮 → 确认弹层 → 删除后列表、时间轴与 localStorage 同步清空（`memos/submissions/reviews` 均为 0）。

### 文档

[task-uri-mcp-guide.md](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/docs/task-uri-mcp-guide.md) 已补充：健康检查 `tools: 8`、三个新工具的参数表与 curl 示例、`delete_task` 的联动清理说明、限制章节更新。
