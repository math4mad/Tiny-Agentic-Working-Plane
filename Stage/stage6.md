为 Task Card 创建 URI， 在Card 上可以作为 链接+ [name]+link的形式拷贝

---

## 执行记录（2026-12-23）

### 1. URI 设计

- 协议：`workingplane://task/<id>`，`id` 经 `encodeURIComponent`。
- 不使用页面路由作为 URI，避免受 host、视图与查询参数影响。
- Markdown 形式：`[任务标题](workingplane://task/<id>)`。

实现：

| 文件 | 内容 |
| --- | --- |
| `src/lib/taskLink.ts` | `TASK_URI_SCHEME`、`taskUri`、`taskMarkdownLink`、`copyToClipboard`（带 textarea 回退） |
| `src/components/CopyTaskLink.tsx` | 任务行悬停显示的复制按钮，成功后切换为勾选图标 |

### 2. 复制入口

- **任务列表行**：悬停出现链接图标，点击复制 Markdown 链接。
- **任务详情**：展示只读 URI，提供「复制」与「复制 Markdown 链接」两个动作，并提示格式。
- **项目看板卡片**：`…` 菜单新增「复制 Markdown 链接」。

### 3. 验证

| 项目 | 结果 |
| --- | --- |
| `pnpm typecheck` | 通过 |
| `pnpm build` | 通过 |
| 列表复制 | 捕获到 `[验证快速添加](workingplane://task/8adb6ac7-…)` |
| 详情复制 | URI 展示正确，复制结果为 `[PouchDB 远程同步验证](workingplane://task/d294c0fd-…)`，按钮切换为勾选 |
| 格式 | 均为 `[name](link)`，符合要求 |

### 4. 已知边界（初版）

- macOS/TinyJS 尚未注册 `workingplane://` 协议，点击 URI 暂时不会唤起应用。
- 后续可增加 `/tasks/<id>` 路由与系统协议注册，让 URI 可直接打开对应 Task Card。

### 5. URI 升级：加入 workspace 段（2026-12-23）

初版 `workingplane://task/<id>` 在多工作区/多设备下无法确定数据源，按建议升级为：

```
workingplane://workspace/<workspaceId>/task/<taskId>
```

实现：

- `WorkspaceState` 新增 `workspaceId`；旧 localStorage 快照首次加载时生成 UUID 并立即落盘。
- `taskUri(workspaceId, id)`、`taskMarkdownLink(task, workspaceId)` 改为必需工作区参数。
- 新增 `parseTaskUri`，同时兼容新格式与旧的 `workingplane://task/<id>`。
- 列表复制、详情复制、看板菜单全部带 workspace 段。

验证：

- `pnpm typecheck`、`pnpm build` 通过。
- 旧工作区快照自动补齐 `workspaceId` 并持久化。
- 复制结果为：
  `[PouchDB 远程同步验证](workingplane://workspace/a13ccc58-…/task/d294c0fd-…)`
- 解析测试：新格式得到 `workspaceId + taskId`，旧格式得到 `workspaceId: null`，非法链接返回 `null`。

以上变更尚未提交。

