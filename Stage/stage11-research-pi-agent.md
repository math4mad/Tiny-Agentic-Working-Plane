# 调研：在 TinyJS 中引入 pi agent 框架

对应任务 `workingplane://workspace/workspace-local/task/592572b2dbc21d68685b29fbc51df3cd`（调研 引入 pi agent 框架做为 chat 组件基础）。完整报告已写入 `.agentworkingplane/Research/53a0a1b8374fe09b9fb9a5eaff53491c.md`，并登记到 `research.json` 与 `context-map.json`。

### 结论

- **不能直接将 `pi-coding-agent` 整包引入 TinyJS 后端**：按 `tinyjs` CLI 的 `esbuild --platform=neutral --main-fields=module,main --external:tjs:*` 打包，`@earendil-works/pi-coding-agent@1.11.0` 的 SDK / 工具导出产生 413 条 Node builtin 解析错误（`node:fs`、`node:path`、`node:child_process`、`node:module`、`node:worker_threads` 等）；旧版 `@mariozechner/pi-coding-agent@0.73.1` 也有 234 条错误。
- **可以引入轻量核心**：`@earendil-works/pi-agent-core` + `@earendil-works/pi-ai` 可在 `platform=neutral` 下打包（agent-core + faux provider 约 255 KB；加 OpenAI / DeepSeek provider 约 1.4 MiB），并在 TinyJS 随附的 `txiki.js 26.11.0` 中通过运行测试：faux provider 完成工具调用闭环（`agent_start → turn → message → tool_execution → agent_end`），DeepSeek provider 对本地 mock SSE 完成流式文本输出。
- **受限功能**：`pi-coding-agent` 的内置工具、Extensions / Skills / Prompt Templates、Session 树 / Compaction、Settings、OAuth 登录（OAuth callback 依赖 node:http）与 Anthropic / Bedrock provider（Node SDK 入口）无法在 txiki 后端直接使用；MCP 客户端 `pi-mcp`、沙箱 `pi-codemode` 也因 Node builtin 不可直接导入。影响最大的是完整 coding agent 生态，轻量对话与自定义工具闭环可用。
- **推荐路线**：继续使用 `pi --mode rpc` 子进程（pi 官方推荐的非 Node 集成方式，当前 `backend/agentRuntime.ts` 已实现）保留完整能力；若未来要脱离外部 pi CLI，再以 `pi-agent-core` + OpenAI 兼容 provider + 自定义任务工具 + 本地 JSONL 会话做轻量内置 Agent。`pi-web-ui` 面向浏览器 Web Components，不建议替换现有 React Chat 面板。

---

返回 [Stage 11 主文档](./stage11.md)。
