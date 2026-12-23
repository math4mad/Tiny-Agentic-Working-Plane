测试这个想法

redux 有一个pouchdb redux的插件， 可以把redux的state 持久化， 同时通过couchdb 与远程同步。 可以创建一个分支测试一下这个方法。1， 引入 https://github.com/medihack/redux-pouchdb-plus，2 建立 couchdb 服务器， 模拟远程同步

---

## 实验记录（2026-12-23）

### 分支与提交

| 项       | 值                                                             |
| -------- | -------------------------------------------------------------- |
| 实验分支 | `experiment/redux-pouchdb-sync`                                |
| 基础提交 | `0eb41ea refactor: 任务数据改由 Redux + Saga 管理`（`main`）   |
| 实验提交 | `abb46dd experiment: redux-pouchdb-plus 持久化与 CouchDB 同步` |
| 变更规模 | 8 个文件，+6124 / −1251（含 `pnpm-lock.yaml`）                 |
| 合并状态 | 未合入 `main`，未推送（GitHub 网络不可达）                     |

### 实现内容

- 依赖：`redux-pouchdb-plus@0.11.1`、`pouchdb-browser@9.0.0`、`express-pouchdb@4.2.0`（内存适配器）、`vite-plugin-node-polyfills`。
- 持久化：`src/store/persistence.ts` 用 `persistentReducer(todoReducer, { name: 'todo' })` 包装切片，`persistentStore({ db })` 作为 store enhancer；`todo` 整片状态写入 PouchDB 文档 `todo`。
- 远程同步：本地库 `working-plane` 与 `http://127.0.0.1:5984/working-plane` 执行 `localDb.sync(remoteDb, { live: true, retry: true })`。
- 启动策略：`RootLayout` 读取 `hasPersistedTasks`，本地快照非空时跳过 API 加载，直接使用 PouchDB 恢复的 Redux 状态。
- 模拟 CouchDB：`scripts/couchdb-mock.mjs`，`pnpm couchdb:mock` 启动在 `127.0.0.1:5984`，提供 `PUT /{db}`、`_changes`、`_bulk_docs` 等复制所需端点。
- 兼容处理：
  - Vite 增加 `events/buffer/process/util/stream` polyfill，解决 PouchDB 9 在浏览器中的 Node 内置模块依赖。
  - 模拟服务回显 `Origin` 并返回 `Access-Control-Allow-Credentials: true`（PouchDB 固定 `credentials: 'include'`，不能用 `ACAO: *`）。
  - 模拟服务为 Node 26 的只读 `req.query` 补 setter，修复 express-pouchdb 的 `_changes` 500。

### 测试结果

| 场景        | 操作                                                   | 结果                                                                                                          |
| ----------- | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------- |
| 本地持久化  | 修改任务后刷新页面                                     | UI 显示「验证快速添加（远程端）」，而 localStorage 仍为「验证快速添加」→ 状态来自 PouchDB，API 加载被正确跳过 |
| 本地 → 远程 | 新建「PouchDB 远程同步验证 明天」                      | CouchDB 文档 `todo` 更新到 rev 4，共 6 条任务，包含新任务                                                     |
| 远程 → 本地 | 模拟第二客户端改写远程文档（替换 `localId`）并修改标题 | 约 3 秒内 UI 无刷新更新为「验证快速添加（远程端）」，本地 PouchDB 文档同步到 rev 5                            |
| 构建检查    | `pnpm typecheck`、`pnpm build`                         | 均通过                                                                                                        |

### 结论与风险

1. **可用但偏实验**：插件能完成 Redux 快照持久化与双向同步，但 `0.11.1` 自 2022 年后未更新，无官方类型（已补 `src/types/redux-pouchdb-plus.d.ts`）。
2. **整片覆盖、无字段级合并**：每个 reducer 对应一个文档，冲突策略是 last-write-wins；多端同时编辑会互相覆盖。
3. **回声过滤限制**：插件用 `localId` 忽略自己产生的变更；外部修改若保留原 `localId` 则不会应用，需按“第二客户端”方式写入才能触发更新。
4. **双真相冲突**：PouchDB 快照与后端 `tasks.json` / MCP 写入可能互相覆盖。生产化建议只持久化 UI 偏好，或将任务拆成按 id 的文档并由 Saga 统一写入。
5. **环境耦合**：远程地址硬编码为 `127.0.0.1:5984`；Node 26 + express-pouchdb 需要上述兼容补丁，真实 CouchDB 3 无此问题。

### 复现步骤

```bash
git switch experiment/redux-pouchdb-sync
pnpm install
pnpm couchdb:mock   # 终端 A，监听 127.0.0.1:5984
pnpm dev            # 终端 B，打开 http://127.0.0.1:5173/today
```

检查远程文档：

```bash
curl http://127.0.0.1:5984/working-plane/todo
```
