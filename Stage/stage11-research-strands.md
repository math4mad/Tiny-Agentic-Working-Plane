# 调研：Strands Agents 与内置 Agent 第二轮

对应任务 `workingplane://workspace/workspace-local/task/69b4d88cd0452ee3444f912262c170e5`（引入内置agent 第二轮调研）。完整报告已写入 `.agentworkingplane/Research/fde8f2b70a8a115b79737db99f25e341.md`，并登记到 `research.json` 与 `context-map.json`。

### 结论

- **Strands TypeScript SDK / Harness 不能直接引入 TinyJS 后端**：按 TinyJS esbuild neutral 参数打包，`@strands-agents/sdk@1.30.0` 的 `Agent` 产生 50 条错误（AWS SDK / Smithy、`session/file-storage.js` 的 `fs`/`path`、MCP Node 配置等）；`@strands-agents/harness@0.8.0` 的 `createHarness` 产生 191 条错误（110 个文件，含 AWS/Anthropic Bedrock、OpenTelemetry Node、tsx/esbuild 等）。即使 browser platform + 外置 Node 模块勉强打包，在 txiki.js 26.11.0 加载仍因模块顶层 `new Intl.ListFormat(...)` 报 `ReferenceError: Intl is not defined`（txiki 无 Intl）。
- **工具生态丰富，但多数与 Agent / Sandbox / Node 绑定**：`tool()` 自定义工具（Zod/JSON Schema、异步/流式回调）、Vended tools（read/write/edit/bash/shell/http-request/web-fetch/notebook/sleep/handoff/stop/python-repl/mcp-router/subagent/swarm/graph 等）、MCP、HITL/Cedar 审批、Session 快照、多 Agent 编排值得借鉴。实测仅 `read/write/edit/http-request/sleep/handoff/stop/makeShell/makePythonRepl/makeMcpRouter` 可单独 neutral 打包（read/write/edit/shell 还依赖 Strands Sandbox）；`bash`、`file-editor`、`notebook`、`web-fetch`、`subagent/swarm/graph`、`programmatic-tool-caller`、`HumanInTheLoop`、`Cedar` 等打包失败。`OpenAIModel` 单独可打包 0.57 MiB 并在 txiki 构造，但只是模型适配器。
- **推荐**：保持现有 `pi --mode rpc` 主链路；轻量内置 Agent 走 `pi-agent-core` + `pi-ai` 并参考 Strands 工具/审批/会话设计；若必须使用 Strands 原生能力（Cedar、Swarm/Graph、Harness 内置工具等），采用 Node sidecar 子进程/本地服务，不直接 import 进 txiki。

---

返回 [Stage 11 主文档](./stage11.md)。
