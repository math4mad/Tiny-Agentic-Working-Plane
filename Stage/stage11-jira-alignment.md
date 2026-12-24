# Project 视图改进（Jira 对齐）

对应任务 `workingplane://workspace/workspace-local/task/11653cf4db092630e851fa9a5b83dec4`（Project 视图改进）。使用 Safari 当前登录会话实测 Jira `TAWP` 项目摘要页与导航 DOM，调研报告已写入 [.agentworkingplane/Research/317d517dcbf445980bb1c38feb0fc384.md](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/.agentworkingplane/Research/317d517dcbf445980bb1c38feb0fc384.md) 并登记到 `research.json` / `context-map.json`。

### 调研结论

- Jira 项目导航页签为「摘要 / 时间线 / 面板 / 日历 / 列表 / 表单 / 开发 / 文档」，末尾「+」打开「视图」选择器：左侧候选（列表、已归档的工作项、待办事项列表、快捷方式、报告、时间线、版本、目标、附件），右侧预览标题与说明，点击「添加到导航」才添加。
- 页签菜单提供「设置为默认 / 重命名 / 左移选项卡 / 右移选项卡 / 移除」；Jira 页签本身 `draggable="false"`，排序靠菜单。本项目按需求改为直接拖动排序，并保留菜单左右移动 / 移除作为可访问性入口。
- 「已归档的工作项」是可选独立视图，不占默认导航；对应本项目新增「归档完成」页签。「待办事项列表」的 backlog 概念对应本项目新增 Pending 暂缓分类。

### 页签配置与拖拽

- [src/domain/projectTabs.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/domain/projectTabs.ts)：定义 `PROJECT_TAB_IDS`（overview / board / list / pending / archive / chat / timeline / stage / git / research / docs）、`DEFAULT_PROJECT_TABS = ['overview', 'board']` 与 `normalizeProjectTabs`。
- [src/hooks/useProjectTabs.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/hooks/useProjectTabs.ts)：按项目持久化到 `localStorage` 的 `working-plane.project-tabs.v1`，支持 `addTab / removeTab / moveTab / reorderTabs`；至少保留一个页签。
- [ProjectTabBar.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/project/ProjectTabBar.tsx) 与 [projectTabMeta.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/project/projectTabMeta.ts)：通过 pointer 事件拖拽页签按目标位置重排（带拖拽高亮与落点高亮）；每页签菜单支持左移 / 右移 / 移除；「+」打开 Jira 风格两栏视图选择器（候选列表 + 预览 +「添加到导航」），添加后进入对应页签。
- [ProjectPage.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/routes/ProjectPage.tsx)：接入 `useProjectTabs` / `ProjectTabBar`，URL 指向隐藏页签时回落到首个可见页签；切换页签显式写入 `tab` 参数，避免重排后回落到错误页签。

### 归档完成与 Pending 暂缓

- 新增 [ProjectCollections.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/project/ProjectCollections.tsx)：
  - `ArchivePanel`（「归档完成」）：列出项目已完成任务（按完成时间倒序），复用 `TaskRow`，可打开详情、取消完成后回到活跃视图；
  - `PendingPanel`（「Pending 暂缓」）：列出 `bucket === 'pending'` 且未完成的任务，空状态提示在任务详情「归属」或右键菜单移入 Pending。
- 数据模型与后端：
  - [src/domain/task.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/domain/task.ts) 新增 `TASK_BUCKETS` 并加入 `pending`；`isOverdue` 排除 Pending；
  - [src/domain/views.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/domain/views.ts) 新增 `pending` 视图与 `VIEW_META`，Pending 任务不出现在收件箱 / 今天 / 计划 / 随时 / 某天；[Sidebar.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/Sidebar.tsx) 与 [index.css](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/index.css) 增加 Pending 图标与 `--list-pending` 令牌；
  - [src/domain/workspace.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/domain/workspace.ts) 摘要新增 `pending` 计数，待办 / 高优不计入 Pending；ProjectPage 活跃看板 / List 过滤 Pending 任务；
  - [TaskDetail.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/TaskDetail.tsx)「归属」新增 Pending 且移入时清空到期日；[TaskContextMenu.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/TaskContextMenu.tsx) / [useTaskMenuActions.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/hooks/useTaskMenuActions.ts) 新增「移到 Pending 暂缓」；[TaskRow.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/TaskRow.tsx) 显示 Pending 徽标；[QuickAdd.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/QuickAdd.tsx) 在 Pending 视图新建任务默认无日期；
  - [validation.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/domain/validation.ts)、[backend/storage.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/backend/storage.ts)、[src/server/taskStore.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/server/taskStore.ts)、[backend/mcp.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/backend/mcp.ts) 接受并校验 `pending` 归属与视图（MCP `bucket` / `view` 枚举同步）。
- [translations.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/i18n/translations.ts) 补齐全部新增中英文文案。

### 验证

- `pnpm typecheck`、`pnpm exec tsc -p tsconfig.backend.json --noEmit`、`pnpm build` 通过；`pnpm run docs` 重新生成 `docs/api`。
- `pnpm smoke:backend`：`BACKEND SMOKE OK`（新增 Pending 创建 / 视图过滤 / 不出现在收件箱断言）。
- TinyJS 桌面端实测：默认只显示 Overview 与 Board；打开「+」视图选择器预览并添加 Pending / 归档完成；拖拽页签成功调整顺序；归档完成列出 14 条已完成任务；右键 `pending test` 选择「移到 Pending 暂缓」后从活跃 Board 消失、页头 Pending 计数为 1、侧栏 Pending 计数为 1 并在 Pending 页签显示徽标；页签菜单移除后自动切换到相邻页签；测试后页签恢复默认（Overview + Board），`pending test` 保留在 Pending 供查看。

---

## 评审修复（第二轮）

对应任务 `workingplane://workspace/workspace-local/task/11653cf4db092630e851fa9a5b83dec4`，处理 Lola 复核评审 `Review/b22b90fc10db02381f9206dabf40579c.md` 提出的 3 个问题：

1. **P2 `summarizeProject` 将 Pending + `in_progress` 任务重复计入进行中**：[workspace.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/domain/workspace.ts) 的 `inProgress` 同样加上 `!isPending`，与活跃看板 / List 口径一致。
2. **P2 领域层 / API / MCP 移入 Pending 未清空 `dueDate`**：[task.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/domain/task.ts) 的 `makeTask` 与 `applyTaskPatch`、[validation.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/domain/validation.ts) 的 `validateTaskDraft` 统一将 Pending 任务的 `dueDate` 归一化为 `null`，使前端与 API / MCP 写入行为一致；报告 §2.1 的拖拽描述同步改为 Pointer Events 实现。
3. **P2 `pointercancel` 后吞掉下一次点击**：[ProjectTabBar.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/project/ProjectTabBar.tsx) 仅在 `drag.moved && !cancelled` 时设置 `suppressClickRef`。

补充测试：页签重排逻辑抽为纯函数 `moveProjectTab` / `reorderProjectTabs`（[projectTabs.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/domain/projectTabs.ts)），[backend-smoke.mjs](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/scripts/backend-smoke.mjs) 新增摘要口径、Pending 日期归一化（makeTask / validateTaskDraft / API / MCP）及页签清洗与重排断言。

验证：`pnpm typecheck`、后端 `tsc`、`pnpm build`、`pnpm smoke:backend`（`BACKEND SMOKE OK`）通过。

---

返回 [Stage 11 主文档](./stage11.md)。
