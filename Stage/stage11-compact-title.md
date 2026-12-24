# 项目标题区更紧凑

对应任务 `workingplane://workspace/workspace-local/task/2a409b9983cf4484f6d545f7c3a6ddea`（Project 视图 标题部分更紧凑一点）。

- [ProjectPage.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/routes/ProjectPage.tsx)：把原先分离的「返回今天」「标题 + 副标题」「指标」「标签」四块合并为两行——第一行依次为返回按钮、进度环、项目名、区域 / 描述与任务总数；第二行横向排列指标与标签徽标（带竖线分隔）；顶部内边距 `pt-6` 收紧为 `pt-3`、指标字号 15px 改为 13.5px、页签高度 `h-9` 改为 `h-8`，为下方内容释放约两行高度。
- 验证：`pnpm typecheck`、`pnpm build` 通过；浏览器预览确认标题区收敛为两行，无运行时报错。

---

返回 [Stage 11 主文档](./stage11.md)。
