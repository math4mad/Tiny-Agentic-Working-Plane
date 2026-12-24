# 侧栏左上角图标避让窗口控制按钮

对应任务 `workingplane://workspace/workspace-local/task/6473b670956b3f96ed08782407881d9e`（左上角图标位置调整）。

- 无边框桌面窗口的红绿灯按钮位于左上角 (18, 18)，原侧栏品牌区 `pt-4` 与按钮重叠。
- [Sidebar.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/Sidebar.tsx)：参照 Tiny-Todo，在侧栏顶部加 `h-11`（44px）`data-tiny-drag` 拖拽留白区，品牌行加 `data-tiny-drag` 且顶部内边距收紧为 `pt-0.5`，图标与标题整体下移避开窗口按钮。
- 验证：`pnpm typecheck`、`pnpm build` 通过。

---

返回 [Stage 11 主文档](./stage11.md)。
