# 中文 / 英文切换设置

对应任务 `workingplane://workspace/workspace-local/task/0437dcbe5dab0ed173ce4aab35aaeaeb`（添加 中文/英文 切换设置）。参照 Tiny-Todo 的 i18n 与 Settings → Language 设计接入界面语言切换。

### i18n 基础设施

- 新增 [src/i18n/translations.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/i18n/translations.ts)：轻量词典以中文原文为 key、英文为翻译值，支持 `{{name}}` 插值；`translate()` 处理静态 key，`translateText()` 处理领域元数据等动态文案；`detectLang()` / `resolveLanguage()` / `intlLocale()` 负责 `system` 语言解析。
- 新增 [src/i18n/index.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/i18n/index.ts)：`useT()` 从 Redux 读取语言偏好，返回 `lang / locale / t / tText`。只翻译界面文案，任务标题、备注、项目名等用户内容保持原文。
- [uiSlice.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/store/uiSlice.ts)：新增 `LanguageMode = 'system' | 'en' | 'zh'`、`language` 状态、`languageChanged` action 与 `working-plane.language` localStorage 持久化（默认 `system`）；[useAppearance.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/hooks/useAppearance.ts) 同步写入 `document.documentElement.lang` 并持久化偏好。

### 语言设置界面

- [LanguageSettings.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/settings/LanguageSettings.tsx)：新建独立语言分区，标题「语言 / Language」、作用域「此设备 / This device」、说明与三段选择器 `System / English / 中文`，与 Tiny-Todo 截图一致。
- [registry.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/settings/registry.ts) 与 [SettingsPanel.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/settings/SettingsPanel.tsx)：`SettingsSectionId` 增加 `language`（Preferences 分组的 Language 项）；设置导航、搜索、分组标题、面板说明与关闭按钮均接入翻译；搜索按当前语言匹配标签 / 说明 / 关键词。

### 界面文案翻译

- 接入范围：侧栏与视图页、任务行 / 列表 / 快捷添加 / 标签 / 右键菜单 / 任务详情 / 协作记录（Memo / 提交 / 评论 / 时间轴）与编辑弹层、项目页页签 / 看板 / 列表 / README / Stage / Research / Git Tree / Chat 页（含投放区、任务栏、Proposal 浮层、终端日志）、常驻 Agent 浮层 / 消息气泡、设置面板（外观 / 语言 / 工作区 / Agent 连接 / 常驻 Agent）。
- 领域元数据通过 `tText()` 翻译：视图标签与描述、优先级 / 状态、Agent 权限档位；日期标签 `formatDueDate()` 支持中英文（Today / Tomorrow / 周一 / Mon / 2026年… / Jan 31, 2026）；活动时间轴按语言生成标题。
- [TaskActivityPanel.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/activity/TaskActivityPanel.tsx) 拆出 [TaskActivityParts.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/activity/TaskActivityParts.tsx)，确保 `src/components` 下文件保持在 400 行以内。

### 验证

- `pnpm typecheck`、`pnpm build` 通过（仅既有 chunk 体积提示）。
- 浏览器预览（`navigator.language = en-US`，默认跟随系统）实测：首屏自动显示英文；打开 Settings → Language 显示 `System / English / 中文` 与「Only the app interface is translated; what you write stays as-is.」；切换到中文后侧栏、设置、任务列表与详情立即切换为中文且 `document.documentElement.lang` 与 `localStorage`（`working-plane.language`）同步更新；切回英文后 Project Chat 页与浏览器任务详情无界面中文残留（用户任务数据保持原文）；控制台无报错；测试后已将语言偏好恢复为 `system`。

---

返回 [Stage 11 主文档](./stage11.md)。
