# 现在转型为与Agent 协作的项目管理软件

1.  增加项目添加区域， 增加新的项目

2.  增加Area 区域， 用于类似的项目的聚合
3.  每个项目增加项目主页， 主页显示的内容就是docs/typescript-types.md 中调研点结果，增加看板视图
4.  todo 项升级为Task Card, 要有优先级， 标签， 属于的项目

---

## 执行记录（2026-12-23）

### 1. 数据模型

| 类型 | 变化 |
| --- | --- |
| `TaskStatus` | 扩展为 `open` / `in_progress` / `completed`，看板三列直接复用 |
| `Task` | 新增 `priority: 'high' \| 'medium' \| 'low'`、`projectId: string \| null` |
| `TaskDraft` / `TaskPatch` | 同步支持 `priority` 与 `projectId` |
| `normalizeTask` | 兼容旧数据：缺失优先级回退 `medium`，缺失项目回退 `null` |
| `Area` / `Project` | 新增 `src/domain/workspace.ts`，Area 聚合项目 |
| `ProjectSummary` | 新增项目摘要指标与标签统计、看板分组函数 |

排序规则调整为「进行中 → 待办 → 已完成」，逾期判断覆盖 `in_progress`。

### 2. 工作区与持久化

- 新增 `workspaceSlice` / `workspaceSelectors`：Area、Project 的创建与读取。
- 工作区写入 `localStorage` 键 `working-plane.workspace.v1`，store 订阅仅在引用变化时落盘。
- 首次启动种子：Area「Product」+ 项目「Tiny-Agentic-Working-Plane」。
- 任务仍由后端 / MCP 的 `tasks.json` 管理，`projectId` 是软引用。

### 3. 界面

- **侧栏**：新增「项目」区，按 Area 分组列出项目；`+` 新建 Area、`⧉` 新建项目。
- **新建弹层**：`WorkspaceDialog` 支持项目名称、所属 Area、项目说明；创建后自动跳转项目主页。
- **项目主页**（`/projects/$projectId`）：
  - 顶部：项目名、Area、说明、任务总数
  - 指标卡：总任务 / 待办 / 进行中 / 已完成 / 逾期·高优
  - 标签分布
  - 快速添加（自动带上 `projectId`）
  - 三列看板：待办 / 进行中 / 已完成，卡片支持移动到其他列
  - 点击卡片打开右侧任务详情
- **Task Card**：列表行展示优先级圆点与文案、所属项目、进行中徽标；详情面板可编辑状态、优先级、所属项目。
- **MCP**：`list_tasks` / `update_task` 的 status 枚举加入 `in_progress`；`create_task` / `update_task` 支持 `priority`、`projectId`。

### 4. 验证

| 项目 | 结果 |
| --- | --- |
| `pnpm typecheck` | 通过 |
| `pnpm build` | 通过（仅既有 chunk 体积提示） |
| `pnpm smoke:backend` | 通过（`BACKEND SMOKE OK`） |
| 新建项目任务 | 项目页快速添加成功，出现在「待办」列，指标变为 1 |
| 状态流转 | 详情切换「进行中」后，卡片移动到看板中间列，列计数更新 |
| 优先级 | 切换为「高优先级」后，卡片与仪表数据更新 |
| 新建 Area | 「Design」写入工作区并在侧栏出现 |
| 新建项目 | 「Agent 协作设计」挂到 Design 下，自动跳转 `/projects/<uuid>`，说明正确显示 |
| 刷新持久化 | 工作区、任务的状态/优先级/项目均保留，无控制台错误 |

### 5. 已知边界

- Area/Project 只存在本机 `localStorage`，未接入后端与 MCP；Agent 目前无法枚举项目。
- `projectId` 无引用完整性校验：删除项目功能尚未实现，避免出现孤儿任务。
- 看板通过菜单移动状态，未实现拖拽。
- 任务没有 `updatedAt`，项目摘要暂不展示「近 7 天更新」指标。
- 生成物 `.build/app/src/main.js` 被 `tinyjs` 改动，提交时应确认是否纳入版本库。

以上变更尚未提交。

