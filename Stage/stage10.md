# Project 视图 第一次增强

根据外部 agent 的草图 ![](/Users/mac/Downloads/snap-temp/project-view.png) 对项目的视图做增强

按照tab项逐项实现

1. TimeLine 暂留页面
2. Stage 项 加载 Stage 文件夹的列表 和摘要， 点击显示详情
3. Git Tree 显示仓库提交信息， 包括worktree的展示
4. Research 显示调研报告的列表和摘要，点击显示详情

---

## 执行记录

### 页签结构

项目页在摘要与标签下方新增一排页签，状态写入 URL `?tab=`，可直接分享：

| 页签 | `?tab=` | 内容 |
| --- | --- | --- |
| Overview 项目总览 | 无 | 原有指标 + QuickAdd + 看板（默认） |
| TimeLine | `timeline` | 暂留页，说明后续会合并 Stage / Git / 任务事件 |
| Stage 阶段总结 | `stage` | `<workspace>/Stage/*.md` 列表、摘要、点击读全文 |
| Git Tree | `git` | 分支、提交列表、worktree 列表 |
| Research 调研文档 | `research` | `.agentworkingplane/Research` 报告列表与摘要 |

切换页签会保留当前视图语义；从看板打开任务详情只在 Overview 下展开。

### 后端

新增 [repo.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/backend/repo.ts) 与 `repo:*` API：

| API | 行为 |
| --- | --- |
| `repo:stage:list` | 读取 `<root>/Stage`，按 mtime 倒序，返回 `name / title / summary / updatedAt / size`；标题取一级标题，摘要取正文前 100 字 |
| `repo:stage:read` | 按文件名读正文；文件名做正则校验，阻止路径穿越 |
| `repo:git:tree` | 在工作区根目录执行 `git log --max-count=30` 与 `git worktree list --porcelain`，返回 `isRepo`、当前分支、提交、worktree、错误信息 |

- Git 参数以数组传给 `tjs.spawn`，不使用 shell。
- 非 Git 仓库返回 `isRepo: false` 与错误文案，界面显示引导而不是崩溃。
- 为 `tjs` 增加了 `readDir` / `spawn` / `stat.mtim` 的最小类型声明。

### 前端

新增 [ProjectPanels.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/project/ProjectPanels.tsx)：

- **StagePanel**：列表（时间 + 标题 + 两行摘要 + 文件名），点击用 `BodyDialog` 按文件名加载 Markdown。
- **GitTreePanel**：Worktree 区（路径、分支、detached、HEAD 缩写）+ 提交区（短 hash、标题、refs 胶囊、作者、时间）；点击提交展开完整 hash / author / ISO 时间。
- **ResearchPanel**：复用 `research:list` / `research:read`，列表与正文弹层。
- **TimelinePanel**：暂留占位。
- 每个面板带刷新按钮与空状态提示；浏览器无后端时提示「仅桌面端可用」。

新增 [repo.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/api/repo.ts) 客户端契约层与 [repoApi.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/shared/repoApi.ts) 共享类型；路由 `ViewSearch` 增加 `tab`。

### 验证

- `pnpm typecheck`、`pnpm build`：通过。
- `pnpm smoke:backend`：全部通过。新增：
  - 未初始化 Git 时 `repo:git:tree` 返回 `isRepo=false` 且带错误；
  - 在临时工作区 `git init` + 提交后，读取到 ≥1 条提交与 ≥1 个 worktree；
  - `repo:stage:list` 返回标题「Stage 演示」与包含「验证」的摘要；
  - `repo:stage:read` 读回正文；
  - 为 smoke 的 `tjs` 桩补齐 `readDir` / `spawn` / `mtim`，旧断言不受影响。
- 浏览器端到端：五个页签均可切换，URL 正确写入 `?tab=`；TimeLine 占位、Stage / Research 空状态、Git Tree「仅桌面端」提示均正常。

### 限制 / 下一步

- 浏览器预览没有后端，Stage / Git / Research 只能看到空状态；真实数据需在 TinyJS 桌面端查看。
- Git Tree 只读 HEAD 历史，尚未提供 diff、文件列表与分支切换。
- Stage 面板只读，不支持在应用内新建或编辑阶段文档。
- TimeLine 仍是占位，后续再聚合 Stage、提交、任务与评论事件。

---

## 第二轮调整

### 1. Overview 默认显示 README

- 新增 `repo:readme`：读取工作区根目录 `README.md` / `readme.md` / `Readme.md`，返回 `exists`、文件名与正文。
- Overview 页签改为 README 渲染视图，缺文件时提示把说明放到 `<workspace>/README.md`。
- 后端方法见 [repo.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/backend/repo.ts)，前端面板为 `ReadmePanel`。

### 2. 看板独立为 Board 页签

- 页签顺序调整为：Overview 项目总览 → Board 看板 → TimeLine → Stage → Git Tree → Research。
- QuickAdd 与看板整体移到 `?tab=board`；任务详情只在 Board 页签展开。
- Overview 不再显示看板，避免与 README 混排。

### 3. 弹窗尺寸加大

| 弹窗 | 之前 | 现在 |
| --- | --- | --- |
| 正文查看（备忘录 / 评论 / Stage / Research） | `max-w-lg` | `max-w-3xl` |
| 工作区与上下文 | `max-w-xl` | `max-w-3xl` |
| 备忘录 / 评论编辑 | `max-w-lg` | `max-w-2xl` |
| 提交记录 | `max-w-md` | `max-w-lg` |

正文弹层内部改为 `max-h-[62vh]` 独立滚动，长文档不会把页面顶长。

### 4. Markdown 渲染模式

- 正文弹层新增「渲染 / 原文」切换，默认渲染；原文为等宽字体、保留换行。
- `MarkdownView` 增加表格支持（`| 表头 |` + 分隔行），README 的表格现在能正常显示。
- 标题字号上调：H1 18px、H2 15px、H3 13.5px，README 与备忘录共享受益。
- 摘要生成会剥离表格分隔行与竖线，列表里不再出现 `| 列 A | 列 B |` 噪声。

### 验证

- `pnpm typecheck`、`pnpm build` 通过；`pnpm smoke:backend` 新增 `repo:readme` 断言并全部通过。
- 浏览器实测：
  - Overview 显示 README 面板与空状态提示；
  - Board 页签显示看板与待办列内联添加，URL 为 `?tab=board`；
  - 备忘录正文（含表格、标题、行内代码）在弹层中以 3xl 宽度渲染，表格列对齐；
  - 「原文」模式显示等宽 Markdown 源码，可切回渲染；
  - 测试用备忘录已从 localStorage 删除，未留在数据里。

---

## 第三轮调整：Board 内联添加

对应任务 `workingplane://workspace/workspace-local/task/d56ebf3531922c6d450414b6044830eb`（样式更新）。

- 移除看板上方的整行 QuickAdd 长栏。
- 「待办」列顶部新增内联输入行（`+ 添加任务`），回车创建，默认落在待办（`open`）。
- 沿用 `parseQuickAdd`，仍支持「整理周会纪要 明天」这类尾部日期，并在输入行右侧显示解析结果。
- 进行中 / 已完成列不提供添加入口，任务通过卡片菜单移动进入。

浏览器实测：Board 顶部不再有长栏；在待办列输入「内联添加验证 明天」回车后，卡片出现在待办列且日期为明天，输入框自动清空；测试任务已删除。

---

## 第四轮调整：看板任务操作与样式对齐 Tiny-Todo

对应任务 `workingplane://workspace/workspace-local/task/05e25829cb14f78698613b2d9a5e29e2`（Board 中 Task 操作和样式参照本机 tiny-todo）。

参照 [Tiny-Todo 的 KanbanBoard](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Todo/src/components/KanbanBoard.tsx) 与 [TaskRow](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Todo/src/components/TaskRow.tsx)：

- **拖拽换列**：卡片 `draggable`，列容器监听 `dragover / dragleave / drop`，拖拽中的卡片降为 45% 透明度，悬停列高亮；落列即更新任务状态。
- **卡片完成勾选**：卡片左侧圆形 checkbox，勾选进入已完成列，取消勾选回到待办；完成态标题灰化并加删除线。
- **优先级旗帜**：用 Tiny-Todo 的 Flag 图标替代圆点，高 / 中 / 低分别用红、琥珀、灰。
- **日期 chip**：`CalendarDays` + 日期，逾期时使用危险色背景。
- **菜单按钮**：默认隐藏，hover / 键盘聚焦时出现；菜单新增「标记完成 / 取消完成」，保留移动列与复制 Markdown 链接。
- **列样式**：`292px` 宽、`rounded-2xl`、细描边、`bg-muted/30`、列间距 `gap-4`；列内卡片间距 8px，空状态居中。
- **卡片样式**：`rounded-xl` + 细描边，hover 才出现阴影；标题最多三行；标签带 emoji。

未照搬：Tiny-Todo 的跨列 plus 创建（本项目仍只在待办列内联添加，遵循上一轮要求）、doing 列内的「待评审」分区、motion 进场动画。

浏览器实测：勾选卡片后任务移入已完成并显示删除线，取消后回到待办；用拖拽从进行中拖到待办，列计数同步变化；测试后已把任务恢复到原来的「进行中」状态。



