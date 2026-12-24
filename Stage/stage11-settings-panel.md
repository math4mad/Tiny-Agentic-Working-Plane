# 设置改为面板

对应任务 `workingplane://workspace/workspace-local/task/0986d87146e9b2869937b407663fcf6c`（设置改为面板，以容纳更多配置项）。

- 侧栏底部原先分开的「工作区」弹层与「外观」下拉合并为单个 **设置** 入口，快捷键 `⌘,` / `Ctrl+,` 可打开。
- 新增 `src/components/settings/`：`SettingsPanel` 采用 Tiny-Todo 式「左侧搜索 + 分组导航 / 右侧滚动内容」布局，宽 `min(94vw, 880px)`、高 `min(78vh, 660px)`。
- 分区：
  - **外观**：主题分段控件、两列配色卡片（亮/暗色样预览）、字号、对比度。
  - **工作区**：仓库目录与切换、上下文地图筛选列表与复制 URI、研究报告列表 / 新建 / 阅读。
  - **Agent 连接**：MCP 运行状态、地址、工具与调用次数、最近调用、刷新与复制客户端配置。
- 分区注册表集中在 `registry.ts`，左侧搜索按标签 / 说明 / 关键词过滤；后续新增配置分区只需追加一项并在 `SectionContent` 注册。
- `uiSlice` 新增 `settingsOpen` 与 `settingsSection`；关闭旧 `ThemeMenu.tsx` 与 `WorkspaceSettingsDialog.tsx`，侧栏 `AgentStatus` 保留。
- 验证：`pnpm typecheck`、`pnpm build` 通过；浏览器实测打开 / 关闭（点击遮罩、Esc、`⌘,`）、导航切换、搜索过滤、配色切换均正常，测试后已恢复暖沙配色且未产生测试数据。

---

返回 [Stage 11 主文档](./stage11.md)。
