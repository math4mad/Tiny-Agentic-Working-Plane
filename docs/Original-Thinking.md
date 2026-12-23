本项目在 [Tiny-Todo App](https://github.com/math4mad/Tiny-Todo) 基础上进行**强化与异构扩展**，而非完全重建，因此部分功能可参考原项目实现。

## 核心目标

进一步强化和提炼 **Human-Agent 协作工作流**，以 **任务卡（Task Card）** 为核心组件，遵循以下设计原则：

- **最小单元**：以「问题 + 上下文」为最小工作单元
- **交接物**：以任务卡作为跨 Agent 的交接载体
- **验收依据**：以写回证据链（write-back evidence chain）作为验收标准
- **持久化**：以随 git 携带的方式实现持久化

工作流程参照：[Tiny-Todo Workflow](https://math4mad.github.io/Tiny-Todo/workflow.html)

## 待解决的关键问题

1. **强化路由系统**：为扩展性考虑，尽早引入 TanStack Router
2. **预留服务端状态空间**：为引入 server-side state 做好架构预留
3. **预留多用户能力**：为多用户场景做好架构预留
4. **Agent操作能力**：从开始就初始化app的 MCP  功能
