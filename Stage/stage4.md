根据 docs/typescript-types.md 结果 切回主分支工作

结果写回本文件

---

## 执行记录（2026-12-23）

### 1. 分支操作

| 项 | 状态 |
| --- | --- |
| 当前分支 | `main` |
| 当前提交 | `0eb41ea refactor: 任务数据改由 Redux + Saga 管理` |
| 与远程 | 领先 `origin/main` 1 个提交（未推送，GitHub 网络不可达） |
| 实验分支 | `experiment/redux-pouchdb-sync`（`abb46dd`）保留，未合并、未删除 |

### 2. 按类型文档核对代码

| 文档声明 | 核对结果 | 处理 |
| --- | --- | --- |
| 状态层核心类型包含 `TodoAction` | 切片只导出了 action creators，没有该类型 | 在 `todoSlice.ts` 增加 `TodoAction = ReturnType<...>` |
| `UiState` 只保存主题/字号，任务在 `todoSlice` | 注释仍称任务由 React Query 管理 | 更新 `uiSlice.ts` 文件头注释 |
| 本地模拟后端文档 | `taskStore.ts` 注释仍提 React Query | 改为 `todoSaga 与界面层无需改动` |
| 首次启动写入 4 条示例任务 | 代码确为 4 条，但其中一条备注写「React Query 负责任务数据」 | 备注改为「任务实体由 Redux 管理，Saga 负责落盘」 |
| `Task` / `TaskDraft` / `TaskPatch`、`TodoState`、动作与选择器、`McpStatus`、`TinyApiBridge`、后端类型、组件 Props | 与代码一致 | 无需修改 |

### 3. 验证结果

| 命令 | 结果 |
| --- | --- |
| `pnpm typecheck` | 通过 |
| `pnpm build` | 通过（仅有 chunk > 500 kB 的既有提示） |
| `pnpm smoke:backend` | 通过（`BACKEND SMOKE OK`，`mcp:status` 统计正常） |

### 4. 变更文件

- `src/store/todoSlice.ts`：新增导出的 `TodoAction` 联合类型
- `src/store/uiSlice.ts`：修正状态边界注释
- `src/server/taskStore.ts`：修正 React Query 过时注释与示例任务备注

以上变更尚未提交。

### 5. 结论与后续候选

- 主分支代码与 `docs/typescript-types.md` 已对齐，实验分支结论不并入 `main`。
- 实验分支的风险（整片覆盖、last-write-wins、与后端双真相）详见 `Stage/stage2.md`。

### 6. 按类型文档补齐 App 修改（本轮）

类型文档定义了 `McpStatus` 与 `mcp:status`，但界面没有消费方；本轮补齐：

| 文件 | 修改 |
| --- | --- |
| `src/api/mcp.ts`（新增） | `canReadMcpStatus`、`fetchMcpStatus()`，浏览器返回 `null` |
| `src/components/AgentStatus.tsx`（新增） | 侧栏底部 Agent 连接面板：状态圆点、地址、工具数/调用数、最近调用、刷新、复制 MCP 配置 |
| `src/components/Sidebar.tsx` | 在「外观」上方挂载 Agent 状态 |
| `docs/typescript-types.md` | 补充 `fetchMcpStatus` 与 `AgentStatus` 的类型声明 |

行为：

- TinyJS 桌面端：挂载时读取 `mcp:status`，每 15 秒刷新；展开面板可复制 `mcp.json` 配置片段。
- 浏览器预览：不发起后端调用，显示「仅桌面端」与说明文案。

验证：

- `pnpm typecheck`、`pnpm build` 通过。
- 浏览器实测：折叠显示「Agent 连接 · 仅桌面端」，展开显示说明，无控制台错误。
- 桌面端实际连接状态依赖 TinyJS 运行时；后端 `mcp:status` 已由 `pnpm smoke:backend` 覆盖。

以上变更尚未提交。
