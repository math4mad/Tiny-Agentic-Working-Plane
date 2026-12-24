# Project 视图引入 Chat 页面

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

返回 [Stage 11 主文档](./stage11.md)。
