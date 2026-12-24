# Task 右键菜单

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

返回 [Stage 11 主文档](./stage11.md)。
