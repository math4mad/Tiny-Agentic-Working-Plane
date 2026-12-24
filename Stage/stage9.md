# 数据存储的设计

参照 [tiny-todo](/Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Todo) 文件结构, 整个系统采用p2p形式， 数据随着Git仓库走

## 步骤

1. Task 添加标签 默认为 Research, Feature, Fix-Bug, Refactor, Performance, Test, Design， 参照![](/Users/mac/Downloads/snap-temp/SCR-20261224-hzfu.png)
2. 构建 .agentworkingplane/ 文件夹， 存储基础信息
3. .agentworkingplane/context-map.json 存储 notes, memos 的URI信息和摘要信息， 提供渐进式披露方法， 减少上下文尺寸， 按需加载
4. notes,memo 文件夹考虑如果可行也可放在.agentworkingplane内， 只在app上展示
5. 添加 Research 文件夹用于添加研究报告

---

## 执行记录

### 调研

- Tiny-Todo 的做法：项目数据放 `.ProjectTask/project.json` + `board.json`，报告放仓库根部 `Research/*.md`，后端用 `projectRoots` / `projectScan` 发现项目。
- 本阶段沿用「纯文件 + 仓库内目录」的思路，但把目录收敛成单个 `.agentworkingplane/`，避免多个隐藏文件夹。
- 标签样式取自参考图：彩色圆点 + emoji + 名称 + 右侧计数；默认集采用 Stage 规定的 7 个。

### 目录结构

```
<workspace root>/
└── .agentworkingplane/
    ├── workspace.json      工作区身份（workspaceId / name / createdAt）
    ├── tasks.json          任务集合
    ├── task-activity.json  备忘录 / 提交 / 评论索引
    ├── research.json       研究报告索引
    ├── context-map.json    渐进式披露索引（可重建）
    ├── Memo/<id>.md
    ├── Review/<id>.md
    └── Research/<id>.md
```

- 根目录指针：`<app data>/workspace.json` → `{ "root": "/Users/mac/AgenticWorkingPlane" }`，默认 `<home>/AgenticWorkingPlane`。
- 根目录就是普通文件夹，可以 `git init` / `git clone`，换机器后指到同一个仓库即可 P2P 同步。
- `mcp.json` 含 token，继续留在应用数据目录，**不进入仓库**（本轮修正了它原本跟随存储路径的问题）。

设计全文见 [storage-design.md](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/docs/storage-design.md)。

### 实现

| 模块 | 变化 |
| --- | --- |
| [storage.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/backend/storage.ts) | 根目录指针、`.agentworkingplane/` 初始化、workspace.json、旧数据迁移、`workspace:root:set` |
| [activity.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/backend/activity.ts) | 路径自动跟随工作区；新增全量快照供上下文地图使用 |
| [research.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/backend/research.ts) | `Research/<id>.md` + `research.json`，创建 / 列表 / 读取正文 |
| [contextMap.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/backend/contextMap.ts) | 汇总 task-note / memo / review / research，写 `context-map.json` |
| [api.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/backend/api.ts) | `workspace:info`、`workspace:root:set`、`workspace:context`、`research:list/create/read` |
| [main.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/backend/main.ts) | 启动时重建上下文地图，失败只记日志 |
| [tags.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/domain/tags.ts) | 7 个默认标签（emoji + 颜色）与输入规范化 |
| [Sidebar.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/Sidebar.tsx) | 新增「标签」区（计数、自定义标签）、底部「工作区」入口 |
| [TaskTags.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/TaskTags.tsx) | 任务详情可增删标签，默认标签走 datalist 建议 |
| [ViewPage.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/routes/ViewPage.tsx) | `?tag=` 过滤 + 可清除的过滤胶囊 |
| [WorkspaceSettingsDialog.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/WorkspaceSettingsDialog.tsx) | 查看/切换根目录、浏览上下文地图、新建与阅读研究报告 |

### 迁移策略

- 首次启动若新目录没有 `tasks.json`，而应用数据目录存在旧 `tasks.json`，则复制任务、协作索引与其中登记的 Memo/Review 正文。
- 旧文件不删除，可回滚。
- 切换工作区不迁移旧数据，避免误把 A 仓库内容灌进 B 仓库。

### 验证

- `pnpm typecheck`、`pnpm build`：通过。
- `pnpm smoke:backend`：全部通过，新增覆盖：
  - `.agentworkingplane/` 与 `workspace.json` 创建，根目录指针只存路径；
  - `workspace:info` 返回的 id 与仓库身份一致；
  - 研究报告写入 `Research/<id>.md`、可读回、出现在列表；
  - 上下文地图包含 task-note / memo / review / research 四类，条目都有 URI 与摘要，并落盘 `context-map.json`；
  - `workspace:root:set` 切到新目录后任务为空、指针更新；
  - 旧数据（任务 + 备忘录正文）成功迁移到 `.agentworkingplane/`。
- 浏览器端到端：
  - 侧栏标签区显示 7 个默认标签与计数，自定义标签 `evidence` 自动追加；
  - 详情里添加 `Feature` 后任务卡出现标签、侧栏计数 1；
  - 点击侧栏标签跳到 `?tag=Feature`，列表只剩 1 项，胶囊可清除；
  - 「工作区」弹层在浏览器中正确提示仅桌面端可用。

### 限制 / 下一步

- 上下文地图目前按需重建（启动 / `workspace:context`），没有文件监听；`git pull` 后需刷新或重启。
- 客户端 `workspaceId` 与仓库 `workspace.json` 尚未合并为单一真相。
- 研究报告还没有任务级关联、删除与编辑。
- 浏览器预览仍是 localStorage，无法体验 `.agentworkingplane/`。
