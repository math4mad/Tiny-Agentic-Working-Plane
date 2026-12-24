/**
 * 协作记录 API（客户端契约层）。
 *
 * 桌面端走后端 `activity:*`（正文写入 Memo / Review 文件夹），
 * 浏览器预览回退到 `src/server/activityStore.ts` 的 localStorage 实现。
 */
import type { ActivityKind, Memo, Review, Submission, TaskActivity } from '@/domain/activity'
import { callBackend } from '@/lib/backend'
import * as store from '@/server/activityStore'
import {
  ACTIVITY_API,
  type ActivityBodyInput,
  type ActivityBodyResult,
  type ActivityDeleteInput,
  type ActivityDeleteResult,
  type ActivityListInput,
  type ActivityListResult,
  type MemoCreateInput,
  type MemoResult,
  type MemoUpdateInput,
  type ReviewCreateInput,
  type ReviewResult,
  type SubmissionCreateInput,
  type SubmissionResult,
} from '@/shared/activityApi'

/** 读取某个任务的全部协作记录。 */
export async function fetchActivity(taskId: string): Promise<TaskActivity> {
  const remote = await callBackend<ActivityListResult>(ACTIVITY_API.list, {
    taskId,
  } satisfies ActivityListInput)
  if (remote) return remote.activity
  return store.listActivity(taskId)
}

/** 新建备忘录。 */
export async function addMemo(input: MemoCreateInput): Promise<Memo> {
  const remote = await callBackend<MemoResult>(ACTIVITY_API.memoCreate, input)
  if (remote) return remote.memo
  return store.createMemo(input)
}

/** 更新备忘录。 */
export async function saveMemo(input: MemoUpdateInput): Promise<Memo> {
  const remote = await callBackend<MemoResult>(ACTIVITY_API.memoUpdate, input)
  if (remote) return remote.memo
  return store.updateMemo(input)
}

/** 读取备忘录正文。 */
export async function fetchMemoBody(id: string): Promise<string> {
  const remote = await callBackend<ActivityBodyResult>(ACTIVITY_API.memoRead, {
    id,
  } satisfies ActivityBodyInput)
  if (remote) return remote.body
  return store.readMemoBody(id)
}

/** 新增提交记录。 */
export async function addSubmission(input: SubmissionCreateInput): Promise<Submission> {
  const remote = await callBackend<SubmissionResult>(ACTIVITY_API.submissionCreate, input)
  if (remote) return remote.submission
  return store.createSubmission(input)
}

/** 新增评论。 */
export async function addReview(input: ReviewCreateInput): Promise<Review> {
  const remote = await callBackend<ReviewResult>(ACTIVITY_API.reviewCreate, input)
  if (remote) return remote.review
  return store.createReview(input)
}

/** 读取评论正文。 */
export async function fetchReviewBody(id: string): Promise<string> {
  const remote = await callBackend<ActivityBodyResult>(ACTIVITY_API.reviewRead, {
    id,
  } satisfies ActivityBodyInput)
  if (remote) return remote.body
  return store.readReviewBody(id)
}

/** 删除一条协作记录（桌面端同时删除正文文件）。 */
export async function removeActivity(kind: ActivityKind, id: string): Promise<void> {
  const remote = await callBackend<ActivityDeleteResult>(ACTIVITY_API.remove, {
    kind,
    id,
  } satisfies ActivityDeleteInput)
  if (remote) return
  await store.removeActivity(kind, id)
}
