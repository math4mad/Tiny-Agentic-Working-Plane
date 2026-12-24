import type {
  ActivityBodyInput,
  ActivityBodyResult,
  ActivityDeleteInput,
  ActivityDeleteResult,
  ActivityListInput,
  ActivityListResult,
  MemoCreateInput,
  MemoResult,
  MemoUpdateInput,
  ReviewCreateInput,
  ReviewResult,
  SubmissionCreateInput,
  SubmissionResult,
} from '../src/shared/activityApi'
import { ACTIVITY_API } from '../src/shared/activityApi'
import type {
  AgentInfo,
  AgentOkResult,
  AgentSendInput,
  AgentSendResult,
  AgentSetInput,
  AgentThreadsResult,
} from '../src/shared/agent'
import { AGENT_API } from '../src/shared/agent'
import type {
  ContextResult,
  ResearchCreateInput,
  ResearchCreateResult,
  ResearchListResult,
  ResearchReadInput,
  ResearchReadResult,
  SetRootInput,
  WorkspaceInfo,
} from '../src/shared/workspaceApi'
import { WORKSPACE_API } from '../src/shared/workspaceApi'
import type {
  GitTree,
  ReadmeResult,
  StageListResult,
  StageReadInput,
  StageReadResult,
} from '../src/shared/repoApi'
import { REPO_API } from '../src/shared/repoApi'
import type {
  TaskCreateInput,
  TaskDeleteInput,
  TaskDeleteResult,
  TaskListQuery,
  TaskListResult,
  TaskMutationResult,
  TaskUpdateInput,
} from '../src/shared/taskApi'
import { DOCS_API } from '../src/shared/docsApi'
import type { DocsInfo } from '../src/shared/docsApi'
import { TASK_API } from '../src/shared/taskApi'
import type { Actor } from '../src/domain/activity'
import * as activityService from './activity'
import * as agentService from './agentService'
import { rebuildContextMap } from './contextMap'
import { docsInfo } from './docs'
import { mcpStatus } from './mcpService'
import { createResearch, listResearch, readResearchBody } from './research'
import { gitTree, listStage, readReadme, readStage } from './repo'
import { setWorkspaceRoot, workspaceInfo } from './storage'
import * as taskService from './tasks'

/**
 * 后端 API 处理器表（页面通过 `tiny.api.call(name, payload)` 调用）。
 *
 * 这里只做参数形状检查，领域规则全部交给 `./tasks` 与 `./activity`，
 * 保证页面与 MCP 行为一致。
 */

/** 把未知 payload 断言为对象。 */
function asRecord(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null) throw new Error('请求参数必须是对象')
  return value as Record<string, unknown>
}

/** 读取必填字符串。 */
function requireString(value: unknown, label: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) throw new Error(`缺少 ${label}`)
  return value
}

/** 读取可空字符串。 */
function optionalString(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

/** 读取参与者；缺省为 Agent。 */
function requireActor(value: unknown): Actor {
  if (typeof value !== 'object' || value === null) return { kind: 'agent', name: 'Agent', modelId: null }
  const record = value as Record<string, unknown>
  return {
    kind: record.kind === 'human' ? 'human' : 'agent',
    name: requireString(record.name, '提交人'),
    modelId: typeof record.modelId === 'string' ? record.modelId : null,
  }
}

export const api: Record<string, TinyApiHandler> = {
  [TASK_API.list]: async (payload): Promise<TaskListResult> => ({
    tasks: await taskService.listTasks((payload ?? {}) as TaskListQuery),
  }),

  [TASK_API.create]: async (payload): Promise<TaskMutationResult> => {
    const input = asRecord(payload) as unknown as TaskCreateInput
    requireString(input.draft?.title ?? '', '任务标题')
    return { task: await taskService.createTask(input.draft) }
  },

  [TASK_API.update]: async (payload): Promise<TaskMutationResult> => {
    const input = asRecord(payload) as unknown as TaskUpdateInput
    const id = requireString(input.id, '任务 id')
    return { task: await taskService.updateTask(id, input.patch ?? {}) }
  },

  [TASK_API.remove]: async (payload): Promise<TaskDeleteResult> => {
    const input = asRecord(payload) as unknown as TaskDeleteInput
    const id = requireString(input.id, '任务 id')
    await taskService.deleteTask(id)
    // 任务删除后联动清理协作记录与 Memo / Review 文件。
    await activityService.deleteActivityForTask(id)
    return { ok: true }
  },

  [ACTIVITY_API.list]: async (payload): Promise<ActivityListResult> => {
    const input = asRecord(payload) as unknown as ActivityListInput
    return { activity: await activityService.listActivity(requireString(input.taskId, '任务 id')) }
  },

  [ACTIVITY_API.memoCreate]: async (payload): Promise<MemoResult> => {
    const input = asRecord(payload) as unknown as MemoCreateInput
    return {
      memo: await activityService.createMemo({
        taskId: requireString(input.taskId, '任务 id'),
        title: requireString(input.title, '备忘录标题'),
        body: requireString(input.body, '备忘录内容'),
        actor: requireActor(input.actor),
      }),
    }
  },

  [ACTIVITY_API.memoUpdate]: async (payload): Promise<MemoResult> => {
    const input = asRecord(payload) as unknown as MemoUpdateInput
    return {
      memo: await activityService.updateMemo({
        id: requireString(input.id, '备忘录 id'),
        title: requireString(input.title, '备忘录标题'),
        body: requireString(input.body, '备忘录内容'),
      }),
    }
  },

  [ACTIVITY_API.memoRead]: async (payload): Promise<ActivityBodyResult> => {
    const input = asRecord(payload) as unknown as ActivityBodyInput
    return { body: await activityService.readMemoBody(requireString(input.id, '备忘录 id')) }
  },

  [ACTIVITY_API.submissionCreate]: async (payload): Promise<SubmissionResult> => {
    const input = asRecord(payload) as unknown as SubmissionCreateInput
    return {
      submission: await activityService.createSubmission({
        taskId: requireString(input.taskId, '任务 id'),
        actor: requireActor(input.actor),
        hash: optionalString(input.hash),
        machine: optionalString(input.machine),
        note: optionalString(input.note),
      }),
    }
  },

  [ACTIVITY_API.reviewCreate]: async (payload): Promise<ReviewResult> => {
    const input = asRecord(payload) as unknown as ReviewCreateInput
    return {
      review: await activityService.createReview({
        taskId: requireString(input.taskId, '任务 id'),
        body: requireString(input.body, '评论内容'),
        kind: input.kind === 'detail' ? 'detail' : 'short',
        rating: typeof input.rating === 'number' ? input.rating : 5,
        actor: requireActor(input.actor),
      }),
    }
  },

  [ACTIVITY_API.reviewRead]: async (payload): Promise<ActivityBodyResult> => {
    const input = asRecord(payload) as unknown as ActivityBodyInput
    return { body: await activityService.readReviewBody(requireString(input.id, '评论 id')) }
  },

  [ACTIVITY_API.remove]: async (payload): Promise<ActivityDeleteResult> => {
    const input = asRecord(payload) as unknown as ActivityDeleteInput
    const kind = input.kind
    if (kind !== 'memo' && kind !== 'submission' && kind !== 'review') {
      throw new Error('缺少记录类型')
    }
    await activityService.deleteActivity(kind, requireString(input.id, '记录 id'))
    return { ok: true }
  },

  [WORKSPACE_API.info]: (): Promise<WorkspaceInfo> => workspaceInfo(),

  [WORKSPACE_API.setRoot]: async (payload): Promise<WorkspaceInfo> => {
    const input = asRecord(payload) as unknown as SetRootInput
    return setWorkspaceRoot(requireString(input.root, '工作区路径'))
  },

  [WORKSPACE_API.context]: async (): Promise<ContextResult> => ({
    context: await rebuildContextMap(),
  }),

  [WORKSPACE_API.researchList]: async (): Promise<ResearchListResult> => ({
    reports: await listResearch(),
  }),

  [WORKSPACE_API.researchCreate]: async (payload): Promise<ResearchCreateResult> => {
    const input = asRecord(payload) as unknown as ResearchCreateInput
    return {
      report: await createResearch({
        title: requireString(input.title, '报告标题'),
        body: requireString(input.body, '报告内容'),
      }),
    }
  },

  [WORKSPACE_API.researchRead]: async (payload): Promise<ResearchReadResult> => {
    const input = asRecord(payload) as unknown as ResearchReadInput
    return { body: await readResearchBody(requireString(input.id, '报告 id')) }
  },

  [REPO_API.stageList]: async (): Promise<StageListResult> => ({ stages: await listStage() }),

  [REPO_API.stageRead]: async (payload): Promise<StageReadResult> => {
    const input = asRecord(payload) as unknown as StageReadInput
    return { body: await readStage(requireString(input.name, 'Stage 文件名')) }
  },

  [REPO_API.gitTree]: async (): Promise<GitTree> => gitTree(),

  [REPO_API.readme]: async (): Promise<ReadmeResult> => readReadme(),

  [TASK_API.mcpStatus]: (): unknown => mcpStatus(),

  [DOCS_API.info]: (): Promise<DocsInfo> => docsInfo(),

  [AGENT_API.info]: async (_payload, app): Promise<AgentInfo> => agentService.agentInfo(app),

  [AGENT_API.send]: async (payload, app): Promise<AgentSendResult> => {
    const input = asRecord(payload) as unknown as AgentSendInput
    return agentService.agentSend(app, { text: input.text })
  },

  [AGENT_API.respond]: (payload): AgentOkResult => {
    const input = asRecord(payload) as unknown as { requestId?: unknown; allow?: unknown }
    return agentService.agentRespond(input)
  },

  [AGENT_API.stop]: (): AgentOkResult => agentService.agentStop(),

  [AGENT_API.reset]: (): AgentOkResult => agentService.agentReset(),

  [AGENT_API.set]: async (payload, app): Promise<AgentInfo> => {
    const input = asRecord(payload) as unknown as AgentSetInput
    return agentService.agentSet(app, input)
  },

  [AGENT_API.threads]: (): AgentThreadsResult => agentService.agentThreads(),
}
