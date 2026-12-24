# 数据存储设计：`.agentworkingplane/`

Stage 9 目标：把任务数据从应用私有目录迁到「随 Git 仓库走」的工作区目录，采用 P2P 友好的纯文件布局；用 `context-map.json` 做渐进式披露，减少 Agent 读取上下文时的体积。

## 1. 工作区根目录

- 应用数据目录只保留一个指针文件：

```
<app data>/workspace.json
{
  "root": "/Users/mac/AgenticWorkingPlane"
}
```

- 默认根目录：`<home>/AgenticWorkingPlane`，可在页面「工作区」弹层里修改。
- 根目录就是一个普通文件夹，可以 `git init`、可以 `git clone` 到另一台机器；对方打开应用后把根目录指到同一个仓库即可同步数据（P2P，无需中心服务）。
- 切换根目录不会搬移旧数据，只切换读取位置；旧目录仍保留，避免误删。

## 2. 目录结构

```
<root>/
└── .agentworkingplane/
    ├── workspace.json      # 工作区身份：workspaceId / name / version / createdAt
    ├── tasks.json          # 任务集合（Task Card 唯一真相）
    ├── task-activity.json  # 备忘录 / 提交 / 评论的元数据索引
    ├── research.json       # 研究报告索引
    ├── context-map.json    # 渐进式披露索引（可重建的缓存）
    ├── Memo/<id>.md        # 备忘录正文
    ├── Review/<id>.md      # 详细评论正文
    └── Research/<id>.md    # 研究报告正文
```

要点：

| 决定 | 理由 |
| --- | --- |
| 元数据与正文分离 | 列表只读索引，正文按 id 加载；Agent 不必一次拉全量内容 |
| 全部为纯文本（JSON + Markdown） | Git diff 可读，P2P 传输无二进制冲突 |
| `context-map.json` 是派生文件 | 任何时候可重建，不进 Git 冲突解决的核心路径 |
| 每个任务一个 id | URI 稳定，跨仓库引用不依赖项目名 |

## 3. workspace.json

```json
{
  "version": 1,
  "workspaceId": "a13ccc58-7c6d-4be6-b0be-a05ebaccc343",
  "name": "AgenticWorkingPlane",
  "createdAt": "2026-12-24T00:00:00.000Z"
}
```

- 首次初始化时生成；`workspaceId` 用于 Task / 环节 URI 的 workspace 段。
- 当前客户端仍保留自己的 workspaceId（localStorage）；两者尚未强同步，详见「已知限制」。

## 4. context-map.json

```json
{
  "version": 1,
  "generatedAt": "2026-12-24T08:00:00.000Z",
  "entries": [
    {
      "id": "task:5db947…",
      "kind": "task-note",
      "taskId": "5db947…",
      "title": "Test domain problem",
      "summary": "补充验收标准…",
      "uri": "workingplane://workspace/<workspaceId>/task/5db947…",
      "updatedAt": "2026-12-23T09:00:00.000Z"
    },
    {
      "id": "memo:a1b2c3…",
      "kind": "memo",
      "taskId": "5db947…",
      "title": "URI 域名规则调研",
      "summary": "结论：workspace 段用于区分数据源…",
      "uri": "workingplane://workspace/<workspaceId>/task/5db947…/memo/a1b2c3…",
      "path": "Memo/a1b2c3….md",
      "updatedAt": "2026-12-24T08:09:00.000Z"
    },
    {
      "id": "research:r1…",
      "kind": "research",
      "title": "Jira 调研",
      "summary": "对 Task Card 的启发…",
      "path": "Research/r1….md",
      "updatedAt": "2026-12-24T08:20:00.000Z"
    }
  ]
}
```

- `kind`：`task-note` / `memo` / `review` / `research`。
- `summary` 控制在 80–120 字，作为「先看摘要，再决定要不要加载正文」的索引。
- 生成时机：应用启动、`workspace:context` 读取、任务或协作记录写入后按需重建。
- `path` 是相对 `.agentworkingplane/` 的路径，Agent 可以直接按路径读文件；`uri` 用于人机共享的稳定引用。

## 5. Research 文件夹

- 每条报告：`Research/<id>.md`，索引存 `research.json`（`id / title / summary / file / createdAt`）。
- 报告标题即文件名摘要来源，正文使用 Markdown；与备忘录共用编辑器与渲染器。
- 报告不归属单个任务，但可以被任意任务的备忘录 / 评论以 URI 或路径引用。

## 5.1 Stage 与 Git（只读）

- `<workspace root>/Stage/*.md`：阶段文档，只读取、不复制；项目视图的 Stage 页签按更新时间倒序列出标题与摘要。
- Git Tree 直接在工作区根目录执行 `git log` 与 `git worktree list`，参数以数组传入，不经 shell。
- 两者都属于「仓库内容」，不写入 `.agentworkingplane/`，因此不需要迁移。

## 6. 默认标签

Stage 9 规定的默认标签集（颜色与 emoji 参照 Things 风格标签栏）：

| 标签 | Emoji | 颜色 |
| --- | --- | --- |
| Research | 💻 | 紫 |
| Feature | ✨ | 紫罗兰 |
| Fix-Bug | 🔥 | 红 |
| Refactor | ♻️ | 绿 |
| Performance | ⚡ | 橙 |
| Test | ✅ | 靛蓝 |
| Design | 🎨 | 粉 |

- 标签仍是任务上的字符串数组，不引入独立实体；默认集只负责展示与建议。
- 侧栏 TAGS 区按默认集列出计数，点击按标签过滤当前视图。

## 7. 兼容与迁移

- 首次启动若新目录没有 `tasks.json`，而旧应用数据目录存在 `tasks.json` / `task-activity.json` / `Memo` / `Review`，则复制到新目录（不删除旧文件）。
- 旧 URI（`workingplane://task/<id>`）继续可解析；workspace 段不影响任务读取。

## 8. 已知限制

- 客户端 `workspaceId` 与仓库 `workspace.json` 的 id 尚未合并为单一真相，context map 里的 URI 以仓库 id 为准。
- `context-map.json` 目前由后端重建，Git 合并冲突时可直接删除再重建。
- 尚无文件监听，外部 `git pull` 后需要重启应用或手动刷新。
- 浏览器预览没有文件系统，仍使用 localStorage（无 `.agentworkingplane/`）。
