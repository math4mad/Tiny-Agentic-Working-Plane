/**
 * 前后端共用的协作记录 API 契约（备忘录 / 提交 / 评论）。
 *
 * 与 `taskApi.ts` 相同：后端处理器、前端调用与类型共用一份定义。
 */
import type { Actor, ActivityKind, Memo, Review, ReviewKind, Submission, TaskActivity } from '../domain/activity'

/** 后端 API 方法名。 */
export const ACTIVITY_API = {
  list: 'activity:list',
  memoCreate: 'activity:memo:create',
  memoUpdate: 'activity:memo:update',
  memoRead: 'activity:memo:read',
  submissionCreate: 'activity:submission:create',
  reviewCreate: 'activity:review:create',
  reviewRead: 'activity:review:read',
  remove: 'activity:delete',
} as const

/** 新建备忘录的入参（正文写入 Memo 文件夹）。 */
export interface MemoCreateInput {
  taskId: string
  title: string
  body: string
  actor: Actor
}

/** 更新备忘录的入参。 */
export interface MemoUpdateInput {
  id: string
  title: string
  body: string
}

/** 新建提交记录的入参。 */
export interface SubmissionCreateInput {
  taskId: string
  actor: Actor
  hash: string
  machine: string
  note: string
}

/** 新建评论的入参（详细评论写入 Review 文件夹）。 */
export interface ReviewCreateInput {
  taskId: string
  body: string
  kind: ReviewKind
  rating: number
  actor: Actor
}

/** 按任务读取协作记录。 */
export interface ActivityListInput {
  taskId: string
}

/** 读取正文的入参；备忘录与评论共用。 */
export interface ActivityBodyInput {
  id: string
}

/** `activity:list` 的返回。 */
export interface ActivityListResult {
  activity: TaskActivity
}

/** 正文读取的返回。 */
export interface ActivityBodyResult {
  body: string
}

/** 单条记录写操作的返回。 */
export interface MemoResult {
  memo: Memo
}

/** 提交记录写操作的返回。 */
export interface SubmissionResult {
  submission: Submission
}

/** 评论写操作的返回。 */
export interface ReviewResult {
  review: Review
}

/** 删除一条协作记录的入参。 */
export interface ActivityDeleteInput {
  kind: ActivityKind
  id: string
}

/** 删除操作的返回。 */
export interface ActivityDeleteResult {
  ok: true
}
