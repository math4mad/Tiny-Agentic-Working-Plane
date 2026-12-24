# Project 视图增加 API 文档页签与设置入口

对应任务 `workingplane://workspace/workspace-local/task/16a09dff0817721a57ec380895f13a49`（Project 视图增加 API 文档 tab）。TypeDoc 生成的静态页面由 App 后端的本地只读 HTTP 服务提供，Project 页签内嵌加载，设置面板增加指向该静态网页的文档入口。

### 后端静态服务

- 新增 [backend/docs.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/backend/docs.ts)：在 `127.0.0.1` 启动文档静态服务器（默认端口 `7318`，占用时回退随机端口）。按工作区根目录解析 `docs/api/`，其次兼容 `docs/`（需存在 `index.html`）；支持常见静态资源 MIME，只允许 `GET` / `HEAD`，解码并拒绝 `.` / `..` / 路径分隔符等穿越路径，缺失文件返回 404。`docsInfo()` 返回是否可用、地址、目录、生成时间、端口与服务状态。
- 新增 [src/shared/docsApi.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/shared/docsApi.ts)：`DOCS_API.info = 'docs:info'` 契约与 `DocsInfo` 类型。
- [backend/api.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/backend/api.ts) 注册 `docs:info`；[backend/main.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/backend/main.ts) 在存储初始化后调用 `initDocs()`，退出时与 MCP 一并 `stopDocs()`。

### 前端界面

- 新增 [src/api/docs.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/api/docs.ts) 与 [src/hooks/useDocsInfo.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/hooks/useDocsInfo.ts)：读取 `docs:info`、处理加载 / 错误 / 刷新；浏览器预览无后端时返回 `null` 并展示仅桌面端说明。
- [ProjectPage.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/routes/ProjectPage.tsx)：新增 **API 文档** 页签（`?tab=docs`，BookOpen 图标），渲染 [ApiDocsPanel.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/project/ApiDocsPanel.tsx)。可用时在 iframe 内加载本地静态页面（支持刷新重载、新窗口打开）；未生成文档时显示 `docs/api` 目录与 `pnpm run docs` 指引。
- 设置面板新增 **API 文档** 分区：`SettingsSectionId` 增加 `docs`，[registry.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/settings/registry.ts) 与 [SettingsPanel.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/settings/SettingsPanel.tsx) 注册；[DocsSettings.tsx](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/components/settings/DocsSettings.tsx) 展示服务状态、地址、文档目录、生成时间，并提供「打开 API 文档」「复制地址」入口。
- [translations.ts](file:///Users/mac/Programming/TinyJS/Tiny-Todo-Projects/Tiny-Agentic-Working-Plane/src/i18n/translations.ts) 补齐新增界面文案的中英文翻译；`pnpm run docs` 重新生成 TypeDoc 静态页，文档中包含新模块。

### 验证

- `pnpm typecheck`、`pnpm exec tsc -p tsconfig.backend.json --noEmit`、`pnpm build` 通过（仅既有 chunk 体积提示）；`pnpm run docs` 成功生成 `docs/api`。
- `pnpm smoke:backend`：`BACKEND SMOKE OK`，新增断言覆盖 `docs:info` 地址与目录、`/` 与 CSS 静态资源返回、路径穿越拒绝、`POST` 返回 405、缺失页面 404。
- TinyJS 桌面端实时验证：Project 页签出现「API 文档」，iframe 正常加载 `docs/api` 并可在页内跳转模块；设置面板出现「API 文档」分区，显示运行中、地址 `http://127.0.0.1:7318/`、目录与生成时间；真实端口 curl 校验 index / CSS / SVG / 404 / 405 / 穿越请求均符合预期。

---

返回 [Stage 11 主文档](./stage11.md)。
