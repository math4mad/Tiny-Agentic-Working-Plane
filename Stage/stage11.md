# 对齐 Tiny-Todo 的视觉与项目视图

本阶段通过 macOS 桌面交互（启动本机 `/Users/mac/Programming/TinyJS/Tiny-Todo/dist/Todo.app`、逐页点击与截图）调研 Tiny-Todo 的界面与交互，并据此更新本项目的配色、侧栏、项目页签与列表面板。

---

## 执行记录

### 调研：实际使用 Todo.app

通过 Quartz 鼠标/键盘事件与窗口截图逐项查看：

| 页面 | 实际观察 |
| --- | --- |
| 整体 | 暖奶油底色、侧栏略深的米色、陶土/铁锈色强调（`+ New`、激活下划线、完成勾选、分数徽标）；卡片 `rounded-2xl`、暖棕细描边 |
| 侧栏 | 应用图标 + 名称；`PROJECTS`（+ Add）、可折叠 `TO-DOS`、`TAGS`（搜索、彩色圆点 + emoji + 计数 + 图钉）；底部整行陶土色 `+ New` 与 `On this Mac` 同步行 |
| Board | 296px 列宽、圆角列容器、卡片带勾选/标题/标签/日期；已完成列默认只渲染最近 `DONE_PREVIEW = 20` 张卡片，其余折叠 |
| Header / Tabs | 标题 + 数量副标题、搜索框、`+ New`；页签 Board / Overview / List / Research / Proposals / Git / Stages / Skills / Code / Snapshots，激活项为底部强调色下划线 |
| List | 顶部居中快速添加栏（`+ New to-do`），下方居中空状态（图标 + 标题 + 提示 + 按钮） |
| Research | 筛选工具条（时间 / 状态 / 标签 / 导出）、数量标题、文件行（标题、文件名、Versions、链接图标） |
| Stages | 数量、时间倒序/正序切换、编号行（标题、文件名、Versions）、`Show remaining N` 折叠 |
| Git | 仓库路径、分支徽标、worktree 胶囊、提交总数、刷新按钮、提交行（短 hash、标题、HEAD/main 徽标、日期） |
| 未照搬 | Proposals、Skills、Code、Snapshots、Autopilot/Agent 席位、trust 选择器、底部浮动 dock、技能快捷芯片 |

### 取舍

- **样式**：引入 Tiny-Todo 的暖沙配色作为默认调色板，同时保留并列四套配色（暖沙 / 经典蓝 / 海洋 / 余烬）与深色、字号、对比度选项，避免直接丢掉 Things Blue 习惯。
- **功能**：只补与「项目 + 任务协作」相关的部分——项目 List 页签、Done 列折叠、面板计数/搜索/排序/Show remaining；不复制独立的 Agent 席位、代码查看器、快照与提案系统。
- **添加任务**：沿用上一轮的「待办列内联添加」，没有照搬 Tiny-Todo 的跨列 plus 和 List 技能芯片。

### 实现

#### 1. 配色与外观

- [uiSlice.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/store/uiSlice.ts)：新增 `palette`（`sand` 默认、`blue`、`ocean`、`ember`）、`textScale`（标准/大/特大）与 `contrast`（标准/高对比），持久化到 localStorage。
- [useAppearance.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/hooks/useAppearance.ts)：把主题、配色、字号、对比度同步为 `<html>` 的 `.dark` 与 `data-palette` / `data-text-scale` / `data-contrast`。
- [index.css](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/index.css)：默认 `sand` 亮/暗两套 OKLCH 令牌（背景 `oklch(0.9746 0.009 78.28)`、强调 `oklch(0.521 0.1386 42.89)` 等，取自 Tiny-Todo）；`blue` / `ocean` / `ember` 各自亮暗两套；高对比模式强化文字、边框与焦点环；补充 `--list-*` 与 `--flag` 语义令牌。
- [ThemeMenu.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/ThemeMenu.tsx)：外观菜单扩展为主题 / 配色 / 字号 / 对比度四组。
- [Sidebar.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/Sidebar.tsx)：顶部改为陶土色圆角应用图标 + 名称 + 副标题，对齐 Tiny-Todo 的侧栏品牌区。

#### 2. 项目页签与 List 页签

- [ProjectPage.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/routes/ProjectPage.tsx)：
  - 页签改为带 Lucide 图标的底部下划线样式，顺序为 Overview → Board → List → TimeLine → Stage → Git Tree → Research。
  - 新增 **List 列表** 页签（`?tab=list`），与 Board 共用 `selectedTask`，从列表打开的任务详情同样以右侧面板显示。
  - **Board**：列容器改为 `bg-card/55` + 细描边；列标题显示「圆点 + 名称 + 计数」；空列按列给出引导文案；已完成列默认只渲染最近 `DONE_PREVIEW = 20` 项，超出时显示「展开其余 N 项 / 收起已完成」。
- [ProjectListPanel.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/project/ProjectListPanel.tsx)：居中 `max-w-3xl` 布局，顶部卡片内复用了 `QuickAdd`；提供全部 / 待办 / 进行中 / 已完成筛选片与计数；空状态显示图标、标题、说明与「去 Board 看板」按钮；有数据时复用 `TaskRow` 展示并支持勾选完成、点击打开详情。

#### 3. 项目扩展面板

原来的 [ProjectPanels.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/project/ProjectPanels.tsx) 超过 400 行，按页签拆成独立文件，共享 `PanelShell`、`Hint`、`PanelToolbar`、`SortToggle` 与 `stamp`：

- [ProjectPanels.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/project/ProjectPanels.tsx)：共享外壳、README、TimeLine。
- [StagePanel.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/project/StagePanel.tsx)：`STAGES · N` 计数、时间倒序/正序切换、默认展示 10 条并支持「展开其余 N 项 / 收起」、点击打开正文弹层。
- [ResearchPanel.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/project/ResearchPanel.tsx)：按标题/摘要/文件名搜索、最新/最早排序、过滤计数（`过滤后/总数`）、无匹配提示。
- [GitTreePanel.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/project/GitTreePanel.tsx)：Worktree 区与 Commits 区分离，保留分支/ref 胶囊、作者、时间与点击展开完整信息。

### 验证

- `pnpm typecheck`：通过。
- `pnpm build`：通过（仅既有 chunk 体积提示）。
- `pnpm smoke:backend`：`BACKEND SMOKE OK`，全部断言通过（本阶段未改后端，作为回归验证）。
- 浏览器预览（`http://localhost:5173/projects/project-working-plane`）实测：
  - 默认 `data-palette="sand"`，`body` 背景为 `oklch(0.9746 0.009 78.28)`；外观菜单可切到「海洋 Ocean」「深色」，再切回「跟随系统」与「暖沙 Sand」，计算样式随之变化。
  - 七个页签均可切换，无新增运行时报错；Stage / Git Tree / Research 在浏览器端按预期显示「仅桌面端」或空状态。
  - List 页签输入「列表页验证 明天」回车后，QuickAdd 解析出「明天」并创建任务，行内出现任务且计数为 1；点击任务从右侧打开详情；点击「删除任务」后恢复为空状态。
  - 测试任务已删除，`.agentworkingplane/tasks.json` 仍为原有 2 条任务，未遗留测试数据。

### 限制 / 下一步

- 浏览器预览不连后端，Stage / Git / Research 的真实数据仍需在桌面端验证；面板逻辑与原接口保持一致。
- Research 面板暂只支持搜索/排序/阅读，新建仍走侧栏「工作区」弹层。
- List 页签仅按状态筛选，没有虚拟滚动；任务量很大时的性能后续再评估。
- Board 的 Done 折叠仅按 20 条做前端截断，未改成服务端分页。
- 默认配色从 Things Blue 切换为暖沙；如需恢复蓝色可在「外观 → 配色」选择经典蓝 Blue。

---

## 后续调整：设置改为面板

对应任务 `workingplane://workspace/workspace-local/task/0986d87146e9b2869937b407663fcf6c`（设置改为面板，以容纳更多配置项）。

- 侧栏底部原先分开的「工作区」弹层与「外观」下拉合并为单个 **设置** 入口，快捷键 `⌘,` / `Ctrl+,` 可打开。
- 新增 `src/components/settings/`：`SettingsPanel` 采用 Tiny-Todo 式「左侧搜索 + 分组导航 / 右侧滚动内容」布局，宽 `min(94vw, 880px)`、高 `min(78vh, 660px)`。
- 分区：
  - **外观**：主题分段控件、两列配色卡片（亮/暗色样预览）、字号、对比度。
  - **工作区**：仓库目录与切换、上下文地图筛选列表与复制 URI、研究报告列表 / 新建 / 阅读。
  - **Agent 连接**：MCP 运行状态、地址、工具与调用次数、最近调用、刷新与复制客户端配置。
- 分区注册表集中在 `registry.ts`，左侧搜索按标签 / 说明 / 关键词过滤；后续新增配置分区只需追加一项并在 `SectionContent` 注册。
- `uiSlice` 新增 `settingsOpen` 与 `settingsSection`；关闭旧 `ThemeMenu.tsx` 与 `WorkspaceSettingsDialog.tsx`，侧栏 `AgentStatus` 保留。
- 验证：`pnpm typecheck`、`pnpm build` 通过；浏览器实测打开 / 关闭（点击遮罩、Esc、`⌘,`）、导航切换、搜索过滤、配色切换均正常，测试后已恢复暖沙配色且未产生测试数据。

---

## 后续调整：添加常驻 Agent

对应任务 `workingplane://workspace/workspace-local/task/aa946d245a8bc6beed1280b9731de83d`（添加 常驻Agent）。参照 Tiny-Todo 的坐席（seat）做法，引入本机 `pi` CLI 作为常驻助手，处理应用内任务、协作记录与工作区查询。

### 后端

- [src/shared/agent.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/shared/agent.ts)：前后端共享契约——`AgentPolicy`（`read` / `confirm` / `trust`）、`AgentRunEvent`（`delta` / `tool` / `status` / `permission` / `done` / `error`）、`AgentThread`、`AgentInfo`、`AGENT_API`、`AGENT_EVENT`、`RESIDENT_THREAD_KEY`，以及纯函数 `piArgs()` 把权限档位映射为 `--tools` 白名单或 `--extension` 确认门。
- [backend/lineProtocol.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/backend/lineProtocol.ts)：`readLines()` 按行读取字节流，`JsonLineWriter` 串行写入 JSONL 记录。
- [backend/piAgentDir.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/backend/piAgentDir.ts)：在应用数据目录生成运行时 `--agent-dir`，符号链接用户 `~/.pi/agent` 的凭证 / 设置 / 扩展，合并 `mcp.json` 并写入内部 `working-plane` MCP 入口；token 以 `${WORKING_PLANE_MCP_TOKEN}` 占位符落盘，真实值只通过子进程环境变量注入。
- [backend/piGate.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/backend/piGate.ts)：内置确认门扩展（`tool_call` 拦截 `bash` / `edit` / `write`，经 `ctx.ui.confirm` 发起确认），写入 `<data>/pi-extensions/working-plane-gate.ts`。
- [backend/agentProbe.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/backend/agentProbe.ts)：探测 pi 可执行文件、版本与 `~/.pi/agent/auth.json` 凭证。
- [backend/agentRuntime.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/backend/agentRuntime.ts)：常驻 `pi --mode rpc` 子进程管理——按工作区根目录 / 权限 / 模型复用或重启，翻译 `message_update` / `tool_execution_*` / `extension_ui_request` / `agent_settled`，通过 `get_session_stats` 落会话指针，支持停止、超时（默认 15 分钟，可用 `WORKING_PLANE_AGENT_TIMEOUT_MS` 覆盖）与空闲回收。
- [backend/agentService.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/backend/agentService.ts)：初始化与偏好 / 会话持久化（`agent.prefs`、`agent.thread`），提供 `agent:info / send / respond / stop / reset / set / threads` 业务入口。
- [backend/main.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/backend/main.ts)：在 `initMcp` 之后调用 `initAgent`，退出时 `shutdownAgent` 回收子进程。
- [backend/api.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/backend/api.ts)：注册 `agent:*` 处理器；运行事件通过 `app.push('agent:event', event)` 推送。
- [backend/tiny.d.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/backend/tiny.d.ts)：补充 `tjs.env`、流式 `stdin` / `stdout` / `stderr`、`spawn` 的 `env` / `cwd` 与 `symlink` 类型。

### 前端

- [src/api/agent.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/api/agent.ts) 与 [src/lib/backend.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/lib/backend.ts)：封装 `agent:*` 调用与 `agent:event` 订阅；浏览器预览无后端时返回空结果并提示仅桌面端可用。
- [src/store/agentSlice.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/store/agentSlice.ts)、[src/store/agentSaga.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/store/agentSaga.ts)：面板开合、状态快照、流式消息合并、确认卡片与历史消息持久化（localStorage，节流写入）。
- [src/hooks/useAgentRuntime.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/hooks/useAgentRuntime.ts)：在 `RootLayout` 挂载一次，订阅事件流并首次拉取状态。
- [src/components/agent/ResidentAgentPanel.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/agent/ResidentAgentPanel.tsx)：右下角浮动对话面板——状态栏、空状态建议、Markdown 回答、工具步骤、允许 / 拒绝确认卡片、停止 / 新会话 / 设置按钮；`⌘J` / `Ctrl+J` 唤起。
- [src/components/agent/AgentMessageItem.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/agent/AgentMessageItem.tsx) 与 [ResidentAgentLauncher.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/agent/ResidentAgentLauncher.tsx)：消息气泡与侧栏入口（带运行状态点）。
- [src/components/settings/ResidentAgentSettings.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/settings/ResidentAgentSettings.tsx)：设置面板新增「常驻 Agent」分区——pi 状态、内部 MCP、权限档位、模型覆盖、会话指针与停止 / 重置 / 打开面板。
- [src/components/settings/registry.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/settings/registry.ts)、[SettingsPanel.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/settings/SettingsPanel.tsx)、[uiSlice.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/store/uiSlice.ts)：注册 `resident` 分区。

### 验证

- `pnpm typecheck`：通过。
- `pnpm build`：通过（仅既有 chunk 体积提示）。
- `pnpm smoke:backend`：`BACKEND SMOKE OK`。新增假 `pi` CLI 覆盖：`agent:info` 探测版本 / 凭证 / 内部 MCP、运行时 `mcp.json` 占位符不落盘 token、用户设置符号链接、确认门扩展生成、流式 `delta` 与工具步骤、`done` 汇总会话、确认门 `permission` → `respond` 允许后继续、`stop` 中断上报、`set` 切换只读 / 模型后重启并恢复会话、`reset` 清空会话指针、空消息拒绝。
- 未在桌面端用真实模型跑完整对话（需本机 pi 登录凭证）；运行时与协议路径已由 smoke 桩覆盖。

---

## 后续调整：项目标题区更紧凑

对应任务 `workingplane://workspace/workspace-local/task/2a409b9983cf4484f6d545f7c3a6ddea`（Project 视图 标题部分更紧凑一点）。

- [ProjectPage.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/routes/ProjectPage.tsx)：把原先分离的「返回今天」「标题 + 副标题」「指标」「标签」四块合并为两行——第一行依次为返回按钮、进度环、项目名、区域 / 描述与任务总数；第二行横向排列指标与标签徽标（带竖线分隔）；顶部内边距 `pt-6` 收紧为 `pt-3`、指标字号 15px 改为 13.5px、页签高度 `h-9` 改为 `h-8`，为下方内容释放约两行高度。
- 验证：`pnpm typecheck`、`pnpm build` 通过；浏览器预览确认标题区收敛为两行，无运行时报错。

---

## 后续调整：侧栏左上角图标避让窗口控制按钮

对应任务 `workingplane://workspace/workspace-local/task/6473b670956b3f96ed08782407881d9e`（左上角图标位置调整）。

- 无边框桌面窗口的红绿灯按钮位于左上角 (18, 18)，原侧栏品牌区 `pt-4` 与按钮重叠。
- [Sidebar.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/Sidebar.tsx)：参照 Tiny-Todo，在侧栏顶部加 `h-11`（44px）`data-tiny-drag` 拖拽留白区，品牌行加 `data-tiny-drag` 且顶部内边距收紧为 `pt-0.5`，图标与标题整体下移避开窗口按钮。
- 验证：`pnpm typecheck`、`pnpm build` 通过。

---

## 后续调整：Project 视图与侧栏动画过渡

对应任务 `workingplane://workspace/workspace-local/task/62f9ab5d401b333c8c35ced1a2d86337`（为 Project 视图和 sidebar 选项增加动画过渡效果）。参照 Tiny-Todo 使用 `motion/react` 组件（Motion，原 Framer Motion）。

- 依赖：`package.json` / `pnpm-lock.yaml` 新增 `motion`。
- [src/main.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/main.tsx)：外层包 `MotionConfig reducedMotion="user"`，遵循系统「减弱动态效果」偏好。
- [Sidebar.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/Sidebar.tsx)：视图、项目、标签的高亮背景改为 `motion.span` + `layoutId`（视图 / 项目共享 `sidebar-active`，标签独立 `sidebar-tag-active`），切换时以弹簧参数（stiffness 520 / damping 38）在选项间滑动；`SidebarLink` / `ProjectLink` 接收显式 `active` 以驱动指示器。
- [ProjectPage.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/routes/ProjectPage.tsx)：
  - 页签高亮下划线改为 `layoutId="project-tab-underline"` 的 `motion.span`，切换页签时滑动；
  - 页签内容用 `AnimatePresence mode="wait"` + 淡入上移 / 淡出过渡（140ms）；
  - 看板卡片用 `AnimatePresence` + `motion.div`，支持新增 / 删除淡入淡出与换列 `layout="position"` 弹簧重排，拖拽时降低透明度。
- 验证：`pnpm typecheck`、`pnpm build` 通过；浏览器预览点击页签、侧栏入口确认下划线 / 指示器元素存在、页面切换正常且无控制台报错。

---

## 后续调整：Task 右键菜单

对应任务 `workingplane://workspace/workspace-local/task/adda200bfd9bc5a8018b8d024ccae813`（Task 右键菜单改进）。参照 Tiny-Todo 的 `TaskRowMenu`，为任务行与看板卡片补上完整右键菜单。

### 菜单与动作

- 新增 [context-menu.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/ui/context-menu.tsx)：基于 Radix `ContextMenu` 的 shadcn 风格浮层，大圆角、分隔线、危险项样式与 DropdownMenu 一致的进出场动画。
- 新增 [TaskContextMenu.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/TaskContextMenu.tsx)：右键菜单项与 Tiny-Todo 对齐——让 pi 开始做这张卡 / 标记完成 / 标记为未完成、置顶 / 取消置顶、安排到今天 / 明天 / 某天 / 清除日期、复制为链接（标题+链接）/ 复制链接、删除。
- 新增 [useTaskMenuActions.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/hooks/useTaskMenuActions.ts)：统一处理菜单动作。
  - 完成切换写 `status`；置顶写 `pinned`；
  - 日期动作沿用现有字段映射：今天 = `bucket: 'today'` + `dueDate: today`，明天 = `bucket: 'inbox'` + `dueDate: tomorrow`，某天 = `bucket: 'someday'` + `dueDate: null`，清除日期 = 回到 `inbox` 并清除 `dueDate`；
  - 「让 pi 开始做这张卡」把任务置为 `in_progress`，打开常驻 Agent 面板并发送包含任务标题、URI 与备注的首条消息，完成后由 pi 通过 `record_submission` 写回；
  - 复制走 `copyToClipboard`，删除 dispatch `deleteRequested`。

### 数据模型

- [task.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/domain/task.ts)：`Task` / `TaskDraft` / `TaskPatch` 新增 `pinned`；`makeTask` 默认 `false`；`normalizeTask` 兼容旧数据补 `false`；`compareTaskOrder` 在同一状态内置顶优先。
- [validation.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/domain/validation.ts)：`NormalizedTaskDraft` 补齐 `pinned` 并校验布尔值；[taskStore.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/server/taskStore.ts) 与 [backend/storage.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/backend/storage.ts) 的 `isTask` 接受缺省或布尔 `pinned`；[backend/mcp.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/backend/mcp.ts) 的 `create_task` / `update_task` 支持 `pinned`。

### 界面接入

- [TaskRow.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/TaskRow.tsx)：整行包进 `TaskContextMenu`（视图列表与项目 List 页签共用）；置顶任务在标题前显示 Pin 图标。
- [ProjectPage.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/routes/ProjectPage.tsx)：看板卡片包进 `TaskContextMenu`，置顶卡片显示 Pin 图标，保留原悬停「⋯」快捷菜单。
- [TaskDetail.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/TaskDetail.tsx)：详情面板标题栏新增置顶 / 取消置顶按钮。

### 验证

- `pnpm typecheck`、`pnpm build` 通过；`pnpm smoke:backend`：`BACKEND SMOKE OK`。
- 浏览器预览（Project List / Board）右键任务实测：菜单项完整显示，置顶后持久化为 `pinned: true` 且行内出现 Pin 图标，再次右键显示「取消置顶」；Board 卡片「安排到今天」写入 `bucket: today`、`dueDate: 2026-12-24` 并显示「今天」；删除后任务从列表与 localStorage 移除。测试任务已清理，控制台无报错。

---

## 调研：在 TinyJS 中引入 pi agent 框架

对应任务 `workingplane://workspace/workspace-local/task/592572b2dbc21d68685b29fbc51df3cd`（调研 引入 pi agent 框架做为 chat 组件基础）。完整报告已写入 `.agentworkingplane/Research/53a0a1b8374fe09b9fb9a5eaff53491c.md`，并登记到 `research.json` 与 `context-map.json`。

### 结论

- **不能直接将 `pi-coding-agent` 整包引入 TinyJS 后端**：按 `tinyjs` CLI 的 `esbuild --platform=neutral --main-fields=module,main --external:tjs:*` 打包，`@earendil-works/pi-coding-agent@1.11.0` 的 SDK / 工具导出产生 413 条 Node builtin 解析错误（`node:fs`、`node:path`、`node:child_process`、`node:module`、`node:worker_threads` 等）；旧版 `@mariozechner/pi-coding-agent@0.73.1` 也有 234 条错误。
- **可以引入轻量核心**：`@earendil-works/pi-agent-core` + `@earendil-works/pi-ai` 可在 `platform=neutral` 下打包（agent-core + faux provider 约 255 KB；加 OpenAI / DeepSeek provider 约 1.4 MiB），并在 TinyJS 随附的 `txiki.js 26.11.0` 中通过运行测试：faux provider 完成工具调用闭环（`agent_start → turn → message → tool_execution → agent_end`），DeepSeek provider 对本地 mock SSE 完成流式文本输出。
- **受限功能**：`pi-coding-agent` 的内置工具、Extensions / Skills / Prompt Templates、Session 树 / Compaction、Settings、OAuth 登录（OAuth callback 依赖 node:http）与 Anthropic / Bedrock provider（Node SDK 入口）无法在 txiki 后端直接使用；MCP 客户端 `pi-mcp`、沙箱 `pi-codemode` 也因 Node builtin 不可直接导入。影响最大的是完整 coding agent 生态，轻量对话与自定义工具闭环可用。
- **推荐路线**：继续使用 `pi --mode rpc` 子进程（pi 官方推荐的非 Node 集成方式，当前 `backend/agentRuntime.ts` 已实现）保留完整能力；若未来要脱离外部 pi CLI，再以 `pi-agent-core` + OpenAI 兼容 provider + 自定义任务工具 + 本地 JSONL 会话做轻量内置 Agent。`pi-web-ui` 面向浏览器 Web Components，不建议替换现有 React Chat 面板。

---

## 调研：Strands Agents 与内置 Agent 第二轮

对应任务 `workingplane://workspace/workspace-local/task/69b4d88cd0452ee3444f912262c170e5`（引入内置agent 第二轮调研）。完整报告已写入 `.agentworkingplane/Research/fde8f2b70a8a115b79737db99f25e341.md`，并登记到 `research.json` 与 `context-map.json`。

### 结论

- **Strands TypeScript SDK / Harness 不能直接引入 TinyJS 后端**：按 TinyJS esbuild neutral 参数打包，`@strands-agents/sdk@1.30.0` 的 `Agent` 产生 50 条错误（AWS SDK / Smithy、`session/file-storage.js` 的 `fs`/`path`、MCP Node 配置等）；`@strands-agents/harness@0.8.0` 的 `createHarness` 产生 191 条错误（110 个文件，含 AWS/Anthropic Bedrock、OpenTelemetry Node、tsx/esbuild 等）。即使 browser platform + 外置 Node 模块勉强打包，在 txiki.js 26.11.0 加载仍因模块顶层 `new Intl.ListFormat(...)` 报 `ReferenceError: Intl is not defined`（txiki 无 Intl）。
- **工具生态丰富，但多数与 Agent / Sandbox / Node 绑定**：`tool()` 自定义工具（Zod/JSON Schema、异步/流式回调）、Vended tools（read/write/edit/bash/shell/http-request/web-fetch/notebook/sleep/handoff/stop/python-repl/mcp-router/subagent/swarm/graph 等）、MCP、HITL/Cedar 审批、Session 快照、多 Agent 编排值得借鉴。实测仅 `read/write/edit/http-request/sleep/handoff/stop/makeShell/makePythonRepl/makeMcpRouter` 可单独 neutral 打包（read/write/edit/shell 还依赖 Strands Sandbox）；`bash`、`file-editor`、`notebook`、`web-fetch`、`subagent/swarm/graph`、`programmatic-tool-caller`、`HumanInTheLoop`、`Cedar` 等打包失败。`OpenAIModel` 单独可打包 0.57 MiB 并在 txiki 构造，但只是模型适配器。
- **推荐**：保持现有 `pi --mode rpc` 主链路；轻量内置 Agent 走 `pi-agent-core` + `pi-ai` 并参考 Strands 工具/审批/会话设计；若必须使用 Strands 原生能力（Cedar、Swarm/Graph、Harness 内置工具等），采用 Node sidecar 子进程/本地服务，不直接 import 进 txiki。

---

## 调整：Project 视图引入 Chat 页面

对应任务 `workingplane://workspace/workspace-local/task/1e261fd1dcd12460c9f5a8ec846c4a96`（Project 视图引入Chat 页面）。按任务要求从 `main` 创建分支 **`feat/project-chat-view`** 尝试新界面；pi agent 后端、RPC 协议与 Redux agent 状态动作均保持不变，只新增 Project Chat 页签界面。

### 界面结构

- [ProjectPage.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/routes/ProjectPage.tsx)：页签栏在 Overview 后新增 **Chat 对话**（`?tab=chat`），渲染 `ProjectChatPanel`，保留既有页签动画与其余页签行为。
- [ProjectChatPanel.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/project/ProjectChatPanel.tsx)：整体为「中间 Chat / Session + 右侧 Proposals / Tasks + 底部状态条」的 IDE 式布局：
  - 中间顶部显示 pi 策略、运行状态、刷新 / 新会话 / 设置按钮；
  - 消息流复用 `AgentMessageItem`，空状态给快捷提问，日期分隔线与自动滚动保持原有体验；
  - 工具确认门与提示复用现有 `agentSlice` 的 `permission` / `notice` / `infoError` 状态；底部 `ChatTerminalPanel` 把 pi 状态与工具步骤转成 `Terminal / Logs` 终端日志（支持复制与折叠）；
  - 右侧 [ChatTaskRail.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/project/chat/ChatTaskRail.tsx)：环境状态条（git 分支 / pi 版本 / Sync）、`Proposals / Tasks` 标签、可拖拽任务卡（状态、优先级、标签与进度）、添加任务到对话按钮；右上悬浮 [ProposalPopover.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/project/chat/ProposalPopover.tsx)，分 **Problem / Context / Deliverables & Acceptance** 三块展示当前任务。
  - [ChatComposer.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/project/chat/ChatComposer.tsx)：大圆角虚线拖拽投放区，含 `Repo: 项目名`、`Docs`、已关联任务 chip 与 `+ Add`；支持拖入任务卡（`text/task-id`）或点击任务卡 `+` 关联，聚焦高亮输入框并显示「拖入即可开始任务」提示；发送时把关联任务标题、URI 与状态拼进消息，仍调用 `agentActions.sendRequested`；运行中可停止，浏览器端保持禁用并提示仅桌面端可用。
  - [ChatPermissionCard.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/project/chat/ChatPermissionCard.tsx)：复用允许 / 拒绝确认门交互。

### 验证

- `pnpm typecheck`、`pnpm build` 通过（仅既有 chunk 体积提示）。
- 浏览器预览在 1280×800 与 1180×760 下实测 Chat 页签布局正常、无控制台报错；用临时任务 / 消息数据验证了消息流、Proposal 浮层展开/收起、`Proposals / Tasks` 切换、点击添加任务与拖拽任务卡到投放区（chip 出现）、Terminal 折叠；测试后已恢复 localStorage 原数据。

---

## 调整：中文 / 英文切换设置

对应任务 `workingplane://workspace/workspace-local/task/0437dcbe5dab0ed173ce4aab35aaeaeb`（添加 中文/英文 切换设置）。参照 Tiny-Todo 的 i18n 与 Settings → Language 设计接入界面语言切换。

### i18n 基础设施

- 新增 [src/i18n/translations.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/i18n/translations.ts)：轻量词典以中文原文为 key、英文为翻译值，支持 `{{name}}` 插值；`translate()` 处理静态 key，`translateText()` 处理领域元数据等动态文案；`detectLang()` / `resolveLanguage()` / `intlLocale()` 负责 `system` 语言解析。
- 新增 [src/i18n/index.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/i18n/index.ts)：`useT()` 从 Redux 读取语言偏好，返回 `lang / locale / t / tText`。只翻译界面文案，任务标题、备注、项目名等用户内容保持原文。
- [uiSlice.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/store/uiSlice.ts)：新增 `LanguageMode = 'system' | 'en' | 'zh'`、`language` 状态、`languageChanged` action 与 `working-plane.language` localStorage 持久化（默认 `system`）；[useAppearance.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/hooks/useAppearance.ts) 同步写入 `document.documentElement.lang` 并持久化偏好。

### 语言设置界面

- [LanguageSettings.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/settings/LanguageSettings.tsx)：新建独立语言分区，标题「语言 / Language」、作用域「此设备 / This device」、说明与三段选择器 `System / English / 中文`，与 Tiny-Todo 截图一致。
- [registry.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/settings/registry.ts) 与 [SettingsPanel.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/settings/SettingsPanel.tsx)：`SettingsSectionId` 增加 `language`（Preferences 分组的 Language 项）；设置导航、搜索、分组标题、面板说明与关闭按钮均接入翻译；搜索按当前语言匹配标签 / 说明 / 关键词。

### 界面文案翻译

- 接入范围：侧栏与视图页、任务行 / 列表 / 快捷添加 / 标签 / 右键菜单 / 任务详情 / 协作记录（Memo / 提交 / 评论 / 时间轴）与编辑弹层、项目页页签 / 看板 / 列表 / README / Stage / Research / Git Tree / Chat 页（含投放区、任务栏、Proposal 浮层、终端日志）、常驻 Agent 浮层 / 消息气泡、设置面板（外观 / 语言 / 工作区 / Agent 连接 / 常驻 Agent）。
- 领域元数据通过 `tText()` 翻译：视图标签与描述、优先级 / 状态、Agent 权限档位；日期标签 `formatDueDate()` 支持中英文（Today / Tomorrow / 周一 / Mon / 2026年… / Jan 31, 2026）；活动时间轴按语言生成标题。
- [TaskActivityPanel.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/activity/TaskActivityPanel.tsx) 拆出 [TaskActivityParts.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/activity/TaskActivityParts.tsx)，确保 `src/components` 下文件保持在 400 行以内。

### 验证

- `pnpm typecheck`、`pnpm build` 通过（仅既有 chunk 体积提示）。
- 浏览器预览（`navigator.language = en-US`，默认跟随系统）实测：首屏自动显示英文；打开 Settings → Language 显示 `System / English / 中文` 与「Only the app interface is translated; what you write stays as-is.」；切换到中文后侧栏、设置、任务列表与详情立即切换为中文且 `document.documentElement.lang` 与 `localStorage`（`working-plane.language`）同步更新；切回英文后 Project Chat 页与浏览器任务详情无界面中文残留（用户任务数据保持原文）；控制台无报错；测试后已将语言偏好恢复为 `system`。

---

## 调整：Task Detail 五项改进

对应任务 `workingplane://workspace/workspace-local/task/d7b3877f1e84b5b63a2f3377fea67a67`（Task Detail 五项改进）。参照 Tiny-Todo 的任务详情交互改版：

- **标签移至顶部字段并支持多选**：新增 [TaskTagsField.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/task-detail/TaskTagsField.tsx)，在详情字段列表中加入「标签」行；下拉选项由默认标签与工作区已有自定义标签组成，带 emoji（自定义标签用 🏷️），勾选时保持菜单打开可连续多选，并提供输入新建标签。「标签」从备注下方移出。
- **备注支持渲染切换**：新增 [TaskNotesField.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/task-detail/TaskNotesField.tsx)，标题行提供「编辑 / 预览」分段切换，预览复用 `MarkdownView` 安全渲染 Markdown；偏好保存到 `localStorage` 的 `working-plane.notes.mode`。
- **优先级增加彩色 Flag**：新增 [TaskPriorityField.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/task-detail/TaskPriorityField.tsx)，触发器与菜单选项统一使用彩色 Flag 图标和同色文字；[taskMeta.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/lib/taskMeta.ts) 的 `PRIORITY_META` 对齐 Tiny-Todo 的 `PRIORITY_COLORS`（高 `#ff453a`、中 `#ff9f0a`、低 `#0a84ff`）；[TaskRow.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/TaskRow.tsx) 的优先级标识也改为彩色 Flag。
- **完成 Circle 跟随优先级颜色**：[TaskDetail.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/TaskDetail.tsx)、[TaskRow.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/TaskRow.tsx) 与 [ProjectPage.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/routes/ProjectPage.tsx) 看板卡片的圆形勾选框在未完成时以优先级颜色描边，完成后恢复默认完成态。
- **任务链接复制移至标题区**：移除底部「任务链接」区块，在详情标题输入框右侧放置链接图标按钮，点击可选择「复制为链接（标题+链接）」或「复制链接（URI）」，复制成功后短暂显示对勾。
- 补齐 [translations.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/i18n/translations.ts) 中新增界面文案的中英文翻译；`TaskDetail.tsx` 保持在 353 行。

### 验证

- `pnpm typecheck`、`pnpm build` 通过（仅既有 chunk 体积提示）。
- 浏览器预览实测：标签下拉显示带 emoji 的多选项并保持打开，可连续勾选 / 取消 / 新建标签；备注「编辑 / 预览」切换正常并持久化；优先级切换为 Low 时详情 Circle、任务行 Circle 与 Flag 均变为蓝色 `#0a84ff`，切回 Medium 后恢复橙色 `#ff9f0a`；标题区链接按钮可见，复制菜单包含两种链接格式。测试后已恢复标签与优先级数据，控制台无新增报错。
