# 添加常驻 Agent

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

返回 [Stage 11 主文档](./stage11.md)。
