# Task Detail 五项改进

对应任务 `workingplane://workspace/workspace-local/task/d7b3877f1e84b5b63a2f3377fea67a67`（Task Detail 五项改进）。参照 Tiny-Todo 的任务详情交互改版：

- **标签移至顶部字段并支持多选**：新增 [TaskTagsField.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/task-detail/TaskTagsField.tsx)，在详情字段列表中加入「标签」行；下拉选项由默认标签与工作区已有自定义标签组成，带 emoji（自定义标签用 🏷️），勾选时保持菜单打开可连续多选，并提供输入新建标签。「标签」从备注下方移出。
- **备注支持渲染切换**：新增 [TaskNotesField.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/task-detail/TaskNotesField.tsx)，标题行提供「编辑 / 预览」分段切换，预览复用 `MarkdownView` 安全渲染 Markdown；偏好保存到 `localStorage` 的 `working-plane.notes.mode`。
- **优先级增加彩色 Flag**：新增 [TaskPriorityField.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/task-detail/TaskPriorityField.tsx)，触发器与菜单选项统一使用彩色 Flag 图标和同色文字；[taskMeta.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/lib/taskMeta.ts) 的 `PRIORITY_META` 对齐 Tiny-Todo 的 `PRIORITY_COLORS`（高 `#ff453a`、中 `#ff9f0a`、低 `#0a84ff`）；[TaskRow.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/TaskRow.tsx) 的优先级标识也改为彩色 Flag。
- **完成 Circle 跟随优先级颜色**：[TaskDetail.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/TaskDetail.tsx)、[TaskRow.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/TaskRow.tsx) 与 [ProjectPage.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/routes/ProjectPage.tsx) 看板卡片的圆形勾选框在未完成时以优先级颜色描边，完成后恢复默认完成态。
- **任务链接复制移至标题区**：移除底部「任务链接」区块，在详情标题输入框右侧放置链接图标按钮，点击可选择「复制为链接（标题+链接）」或「复制链接（URI）」，复制成功后短暂显示对勾。
- 补齐 [translations.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/i18n/translations.ts) 中新增界面文案的中英文翻译；`TaskDetail.tsx` 保持在 353 行。

### 验证

- `pnpm typecheck`、`pnpm build` 通过（仅既有 chunk 体积提示）。
- 浏览器预览实测：标签下拉显示带 emoji 的多选项并保持打开，可连续勾选 / 取消 / 新建标签；备注「编辑 / 预览」切换正常并持久化；优先级切换为 Low 时详情 Circle、任务行 Circle 与 Flag 均变为蓝色 `#0a84ff`，切回 Medium 后恢复橙色 `#ff9f0a`；标题区链接按钮可见，复制菜单包含两种链接格式。测试后已恢复标签与优先级数据，控制台无新增报错。

---

返回 [Stage 11 主文档](./stage11.md)。
