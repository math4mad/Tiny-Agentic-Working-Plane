# Project 视图与侧栏动画过渡

对应任务 `workingplane://workspace/workspace-local/task/62f9ab5d401b333c8c35ced1a2d86337`（为 Project 视图和 sidebar 选项增加动画过渡效果）。参照 Tiny-Todo 使用 `motion/react` 组件（Motion，原 Framer Motion）。

- 依赖：`package.json` / `pnpm-lock.yaml` 新增 `motion`。
- [src/main.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/main.tsx)：外层包 `MotionConfig reducedMotion="user"`，遵循系统「减弱动态效果」偏好。
- [Sidebar.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/Sidebar.tsx)：视图、项目、标签的高亮背景改为 `motion.span` + `layoutId`（视图 / 项目共享 `sidebar-active`，标签独立 `sidebar-tag-active`），切换时以弹簧参数（stiffness 520 / damping 38）在选项间滑动；`SidebarLink` / `ProjectLink` 接收显式 `active` 以驱动指示器。
- [ProjectPage.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/routes/ProjectPage.tsx)：
  - 页签高亮下划线改为 `layoutId="project-tab-underline"` 的 `motion.span`，切换页签时滑动；
  - 页签内容用 `AnimatePresence mode="wait"` + 淡入上移 / 淡出过渡（140ms）；
  - 看板卡片用 `AnimatePresence` + `motion.div`，支持新增 / 删除淡入淡出与换列 `layout="position"` 弹簧重排，拖拽时降低透明度。
- 验证：`pnpm typecheck`、`pnpm build` 通过；浏览器预览点击页签、侧栏入口确认下划线 / 指示器元素存在、页面切换正常且无控制台报错。

---

返回 [Stage 11 主文档](./stage11.md)。
