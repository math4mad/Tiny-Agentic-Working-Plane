/**
 * Task Card 的协作环节：备忘录、提交记录、评论与时间轴。
 *
 * 设计要点：
 * - 每条记录都带 `taskId`，并按任务分组返回；
 * - 长正文（备忘录、详细评论）落成 Markdown 文件，元数据只保留标题与摘要；
 * - 每个环节都能生成 `workingplane://…` URI，便于在文档与 Agent 之间引用。
 */
import type { Lang } from '../i18n/translations'
import type { Task } from './task'

/** 参与者类型：Agent 或 Human。 */
export type ActorKind = 'agent' | 'human'

/** 一条记录的提交者。Agent 需要标注模型 id。 */
export interface Actor {
  kind: ActorKind
  name: string
  modelId: string | null
}

/** 备忘录元数据；正文通过 URI / 文件按需加载。 */
export interface Memo {
  id: string
  taskId: string
  title: string
  summary: string
  actor: Actor
  createdAt: string
  updatedAt: string
}

/** 一次提交记录：谁、在哪台机器、提交了什么。 */
export interface Submission {
  id: string
  taskId: string
  actor: Actor
  hash: string
  machine: string
  note: string
  createdAt: string
}

/** 评论类型：简短评论直接内联，详细评论使用 Markdown 文件。 */
export type ReviewKind = 'short' | 'detail'

/** 评论元数据；`rating` 为 1–5 分。 */
export interface Review {
  id: string
  taskId: string
  actor: Actor
  rating: number
  kind: ReviewKind
  summary: string
  createdAt: string
}

/** 某个任务的全部协作记录。 */
export interface TaskActivity {
  memos: Memo[]
  submissions: Submission[]
  reviews: Review[]
}

/** 可生成 URI 的环节类型。 */
export const ACTIVITY_KINDS = ['memo', 'submission', 'review'] as const

/** 环节类型。 */
export type ActivityKind = (typeof ACTIVITY_KINDS)[number]

/** 空记录集合；只读复用，避免每次渲染新建对象。 */
export const EMPTY_ACTIVITY: TaskActivity = { memos: [], submissions: [], reviews: [] }

/** 生成空记录集合（写入前需要新数组时使用）。 */
export function emptyActivity(): TaskActivity {
  return { memos: [], submissions: [], reviews: [] }
}

/** 默认的 Agent 参与者。 */
export const DEFAULT_AGENT: Actor = { kind: 'agent', name: 'Agent', modelId: null }

/** 默认的 Human 参与者。 */
export const DEFAULT_HUMAN: Actor = { kind: 'human', name: 'Human', modelId: null }

/** 环节 URI 的最后一段。 */
export function activityUri(
  workspaceId: string,
  taskId: string,
  kind: ActivityKind,
  id: string,
): string {
  return `workingplane://workspace/${encodeURIComponent(workspaceId)}/task/${encodeURIComponent(taskId)}/${kind}/${encodeURIComponent(id)}`
}

/** 参与者显示名：Agent 附带模型 id。 */
export function actorLabel(actor: Actor): string {
  if (actor.kind === 'agent' && actor.modelId !== null && actor.modelId.length > 0) {
    return `${actor.name} · ${actor.modelId}`
  }
  return actor.name
}

/** 参与者 emoji，用于紧凑行与时间轴。 */
export function actorEmoji(actor: Actor): string {
  return actor.kind === 'agent' ? '🤖' : '👨‍💻'
}

/** 把 Markdown 压成一句话摘要：去掉标记、取第一行、截断。 */
export function summarizeMarkdown(markdown: string, limit = 80): string {
  const plain = markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/^\s*\|?[\s:|-]+\|?\s*$/gm, ' ')
    .replace(/\|/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[#>*_`~-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (plain.length <= limit) return plain
  return `${plain.slice(0, limit)}…`
}

/** 时间轴事件类型。 */
export type TimelineKind = 'created' | 'memo' | 'submission' | 'review' | 'completed'

/** 时间轴上的一项。 */
export interface TimelineEvent {
  id: string
  at: string
  kind: TimelineKind
  title: string
  detail: string
  /** 环节自身的 URI；任务创建 / 完成时为空。 */
  uri: string | null
}

/**
 * 把任务与其协作记录合并成时间轴。
 *
 * 顺序按时间升序；同一毫秒内保持「创建 → 环节 → 完成」的稳定顺序。
 */
export function timelineFor(
  task: Task,
  activity: TaskActivity,
  workspaceId: string,
  lang: Lang = 'zh',
): TimelineEvent[] {
  const en = lang === 'en'
  const events: TimelineEvent[] = [
    {
      id: `${task.id}:created`,
      at: task.createdAt,
      kind: 'created',
      title: en ? 'Task created' : '创建任务',
      detail: task.title,
      uri: null,
    },
  ]

  for (const memo of activity.memos) {
    events.push({
      id: memo.id,
      at: memo.createdAt,
      kind: 'memo',
      title: en ? `Memo · ${memo.title}` : `备忘录 · ${memo.title}`,
      detail: memo.summary,
      uri: activityUri(workspaceId, task.id, 'memo', memo.id),
    })
  }

  for (const submission of activity.submissions) {
    events.push({
      id: submission.id,
      at: submission.createdAt,
      kind: 'submission',
      title: en
        ? `${actorEmoji(submission.actor)} Submission · ${actorLabel(submission.actor)}`
        : `${actorEmoji(submission.actor)} 提交 · ${actorLabel(submission.actor)}`,
      detail: [submission.hash, submission.machine].filter((part) => part.length > 0).join(' · '),
      uri: activityUri(workspaceId, task.id, 'submission', submission.id),
    })
  }

  for (const review of activity.reviews) {
    events.push({
      id: review.id,
      at: review.createdAt,
      kind: 'review',
      title: en
        ? `${actorEmoji(review.actor)} Review · ${review.rating} / 5`
        : `${actorEmoji(review.actor)} 评论 · ${review.rating} 分`,
      detail: review.summary,
      uri: activityUri(workspaceId, task.id, 'review', review.id),
    })
  }

  if (task.completedAt !== null) {
    events.push({
      id: `${task.id}:completed`,
      at: task.completedAt,
      kind: 'completed',
      title: en ? 'Task completed' : '完成任务',
      detail: task.title,
      uri: null,
    })
  }

  return events.sort((a, b) => a.at.localeCompare(b.at))
}
