# 样式第一次重构

## research

1. 参照 https://culturedcode.com/things/features/ 图片
2. omputer use research things app in this machine

### 官网参考图观察

抓取 features 页面并保存关键截图（临时目录 `/tmp/things-ref/`，未入库）：

| 文件 | 内容 |
| --- | --- |
| `ZlUzEzbgql.png` | 全平台总览：Mac 项目详情 + iPhone 今天 + iPad 今天 |
| `4swijgIQly.png` | Today 列表：日历事件块、任务行、This Evening 分组 |
| `hW8RVyZs8x.png` | 项目页：进度圆环标题、标签行、蓝色 heading 分组 |
| `oFoTZ7TF6Z.png` | Quick Find 浮层：结果高亮、计数徽标、日期 pill |

提炼出的视觉规则：

- **纸张感**：内容区纯白、侧栏暖灰；分隔线是 1px 发丝线，几乎没有卡片描边。
- **大标题 + 彩色列表图标**：标题 20–24px semibold，图标与侧栏一致且各自着色。
- **任务行**：圆形空心勾选框（约 18–20px）、15–16px 标题、12–13px 灰色备注；行间靠留白而非分割线。
- **元信息**：截止日期在右侧，逾期用粉红旗标；标签是描边小胶囊，不是实心块。
- **分组标题**：项目内 heading 使用主题蓝 + 下方发丝线 + 右侧 `⋯`。
- **侧栏**：行高约 26px、13px 文字；「今天」计数是红色实心胶囊，其余计数是灰色数字。
- **工具条**：底部一排图标按钮（新增、日期、移动、搜索），低调且等距。

### 本机 Things 3 观察（computer use）

窗口 1180×768，与 `tinyjs.json` 中的默认窗口尺寸一致：

- 侧栏约 190px：背景比内容区略深，右侧 1px 发丝线；六个列表图标分别为蓝、金、红、青、棕、绿。
- 列表行 13px，当前项为浅灰圆角填充，不加粗；右侧计数 11px 灰色（今天为红色胶囊）。
- 项目在侧栏是「小空心进度圈 + 名称」，未分组项目直接列在列表下方。
- 主区标题「今天」约 20px，前置 18px 金色星星；标题下是快速新增行「新建待办事项」。
- 快速新增行**没有边框**：一个方形勾选框 + 灰色占位文字，与任务行同构。
- 底部工具条：`+`、日历、箭头、搜索四个图标，间距很大，颜色为次级灰。

截图（computer use 临时目录）：

`/var/folders/f4/z0n_1n4x4pjc_v9hddtvx14r0000gp/T/trae/computer-use/20261224/screenshots/`

## add more style

### 主题令牌（`src/index.css`）

| 令牌 | 变化 |
| --- | --- |
| `--background` | 提升为纯白，让内容区成为「纸」 |
| `--sidebar` | 改为暖灰 `oklch(0.968 0.002 75)`，与白色内容区拉开层次 |
| `--sidebar-accent` | 选中态改为中性浅灰，去掉冷蓝倾向 |
| `--list-inbox` … `--list-logbook` | 新增六个视图图标色（蓝 / 金 / 红 / 青 / 棕 / 绿），暗色模式单独提亮 |
| `--flag` | 新增到期旗标 / 今天徽标的粉红色 |
| 滚动条 | 统一 8px 细滚动条，滑块用前景色 16% 透明度 |

`@theme inline` 同步导出 `text-list-*` 与 `bg-flag`，组件不直接写十六进制颜色。

### 组件改动

| 文件 | 改动 |
| --- | --- |
| [Sidebar.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/Sidebar.tsx) | 宽度 240→236px；导航行 32px / 13.5px；图标按视图着色；「今天」计数改为红色胶囊；品牌区与「项目」标签降级为 10–11px 大写小标题；导出 `VIEW_ICONS` / `VIEW_ICON_CLASS` 供页面标题复用 |
| [ViewPage.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/routes/ViewPage.tsx) | 内容改为 720px 居中列；标题 22px + 彩色视图图标；描述与计数降到 12–12.5px |
| [TaskList.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/TaskList.tsx) | 去掉行间 gap，日期分组标题改为 11px；空态文案收窄 |
| [TaskRow.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/TaskRow.tsx) | 勾选框改为 18px 圆形；标题 15px、备注 12.5px；逾期日期用旗标 + `text-flag`；标签改为描边胶囊；悬停底色降到 `accent/55` |
| [QuickAdd.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/QuickAdd.tsx) | 从带边框输入框改为 Things 式无边框行：加号 + 占位文字，悬停 / 聚焦时整行浅灰底 |
| [TaskDetail.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/TaskDetail.tsx) | 重排为「标题区 + 字段表 + 备注 + 链接 + 页脚」：字段表为发丝线分隔的 5 行（到期日 / 归属 / 状态 / 优先级 / 项目），值右对齐；备注改为无边框；任务链接收进浅灰块；页脚固定「删除任务」 |
| [ProjectPage.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/routes/ProjectPage.tsx) | 标题前增加 SVG 进度圆环（完成数 / 总数）；五张指标卡改为一行数字；标签改为描边胶囊；看板列改为 `rounded-xl` 浅灰底、卡片改为发丝线描边 |
| [AgentStatus.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/AgentStatus.tsx) | 折叠行 32px / 12.5px，右侧状态降到 10.5px |

### 验证

- `pnpm typecheck`：通过。
- `pnpm build`：通过；构建产物确认包含 `bg-flag`、`text-list-today`、`w-59`、`max-w-180`、`size-5.5`、`h-4.25` 等新工具类。
- 浏览器（`pnpm dev`，`http://127.0.0.1:5173`）逐屏截图检查：
  - 今天列表：彩色侧栏图标、红色今天计数、720px 居中列、无边框快速新增行、圆形勾选框。
  - 任务详情：字段表右对齐值、无边框备注、链接块内 URI 自动换行、页脚删除按钮。
  - 项目页：进度圆环、单行指标、三列浅灰看板与描边卡片。
  - 深色模式：切换后侧栏、看板列、卡片层级正常，旗标色仍可辨。
- 修复过程：详情面板的 URI 使用 `truncate` 时，Radix ScrollArea 的 `display: table` 内层被长字符串撑到 703px，把右对齐字段值挤出可视区；改为 `break-all` 换行后内层宽度回到 360px。

### 未做 / 后续

- 没有新增功能：标签筛选、侧栏折叠、Esc 关闭详情等交互都未加入，本次只改样式。
- 侧栏面积 / 项目层级仍是平铺列表；Things 的折叠 chevron 需要额外状态，留给后续。
- 深色模式下看板列与内容区对比偏低，若后续继续打磨可单独提高 `--muted` 在暗色下的亮度。
