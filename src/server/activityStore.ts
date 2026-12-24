// 浏览器回退：协作记录存 localStorage，正文内联（没有文件系统）。
import {
  summarizeMarkdown,
  type ActivityKind,
  type Memo,
  type Review,
  type Submission,
  type TaskActivity,
} from '@/domain/activity'
import type {
  MemoCreateInput,
  MemoUpdateInput,
  ReviewCreateInput,
  SubmissionCreateInput,
} from '@/shared/activityApi'

/**
 * 本地模拟的协作记录服务，接口与 `backend/activity.ts` 对齐。
 *
 * 桌面端把正文写进 Memo / Review 文件夹；浏览器预览没有文件系统，
 * 因此正文与元数据一起落进同一份 localStorage。
 */

const STORAGE_KEY = 'working-plane.task-activity.v1'

/** 内联正文的备忘录。 */
interface LocalMemo extends Memo {
  body: string
}

/** 内联正文的评论。 */
interface LocalReview extends Review {
  body: string
}

/** 本地索引。 */
interface LocalIndex {
  memos: LocalMemo[]
  submissions: Submission[]
  reviews: LocalReview[]
}

/** 模拟往返时间。 */
const delay = (ms = 80): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

/** 读取本地索引；损坏时降级为空集合。 */
function readIndex(): LocalIndex {
  try {
    const parsed = JSON.parse(
      localStorage.getItem(STORAGE_KEY) ?? '{"memos":[],"submissions":[],"reviews":[]}',
    ) as Partial<LocalIndex>
    return {
      memos: Array.isArray(parsed.memos) ? parsed.memos : [],
      submissions: Array.isArray(parsed.submissions) ? parsed.submissions : [],
      reviews: Array.isArray(parsed.reviews) ? parsed.reviews : [],
    }
  } catch {
    return { memos: [], submissions: [], reviews: [] }
  }
}

/** 整体写回。 */
function writeIndex(index: LocalIndex): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(index))
  } catch {
    // 存储不可用时保持内存态可继续使用。
  }
}

/** 生成 32 位十六进制 id，与桌面端 `makeId()` 的形状一致。 */
function makeId(): string {
  return [...crypto.getRandomValues(new Uint8Array(16))]
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
}

/** 去掉内联正文后的对外形状。 */
function toMemo({ body: _body, ...memo }: LocalMemo): Memo {
  void _body
  return memo
}

/** 去掉内联正文后的对外形状。 */
function toReview({ body: _body, ...review }: LocalReview): Review {
  void _body
  return review
}

/** 任务的全部协作记录（按时间升序）。 */
export async function listActivity(taskId: string): Promise<TaskActivity> {
  await delay()
  const index = readIndex()
  const byTime = <T extends { createdAt: string }>(items: T[]): T[] =>
    [...items].sort((a, b) => a.createdAt.localeCompare(b.createdAt))

  return {
    memos: byTime(index.memos.filter((memo) => memo.taskId === taskId)).map(toMemo),
    submissions: byTime(index.submissions.filter((item) => item.taskId === taskId)),
    reviews: byTime(index.reviews.filter((item) => item.taskId === taskId)).map(toReview),
  }
}

/** 新建备忘录。 */
export async function createMemo(input: MemoCreateInput): Promise<Memo> {
  const title = input.title.trim()
  const body = input.body.trim()
  if (title.length === 0) throw new Error('备忘录标题不能为空')
  if (body.length === 0) throw new Error('备忘录内容不能为空')

  await delay()
  const now = new Date().toISOString()
  const memo: LocalMemo = {
    id: makeId(),
    taskId: input.taskId,
    title,
    summary: summarizeMarkdown(body),
    actor: input.actor,
    createdAt: now,
    updatedAt: now,
    body,
  }
  const index = readIndex()
  index.memos.push(memo)
  writeIndex(index)
  return toMemo(memo)
}

/** 更新备忘录。 */
export async function updateMemo(input: MemoUpdateInput): Promise<Memo> {
  const title = input.title.trim()
  const body = input.body.trim()
  if (title.length === 0) throw new Error('备忘录标题不能为空')
  if (body.length === 0) throw new Error('备忘录内容不能为空')

  await delay()
  const index = readIndex()
  const memo = index.memos.find((item) => item.id === input.id)
  if (!memo) throw new Error('备忘录不存在或已被删除')
  memo.title = title
  memo.body = body
  memo.summary = summarizeMarkdown(body)
  memo.updatedAt = new Date().toISOString()
  writeIndex(index)
  return toMemo(memo)
}

/** 读取备忘录正文。 */
export async function readMemoBody(id: string): Promise<string> {
  await delay()
  const memo = readIndex().memos.find((item) => item.id === id)
  if (!memo) throw new Error('备忘录不存在或已被删除')
  return memo.body
}

/** 新增提交记录。 */
export async function createSubmission(input: SubmissionCreateInput): Promise<Submission> {
  if (input.actor.name.trim().length === 0) throw new Error('请填写提交人')

  await delay()
  const submission: Submission = {
    id: makeId(),
    taskId: input.taskId,
    actor: input.actor,
    hash: input.hash.trim(),
    machine: input.machine.trim(),
    note: input.note.trim(),
    createdAt: new Date().toISOString(),
  }
  const index = readIndex()
  index.submissions.push(submission)
  writeIndex(index)
  return submission
}

/** 新增评论。 */
export async function createReview(input: ReviewCreateInput): Promise<Review> {
  const body = input.body.trim()
  if (body.length === 0) throw new Error('评论内容不能为空')

  await delay()
  const review: LocalReview = {
    id: makeId(),
    taskId: input.taskId,
    actor: input.actor,
    rating: Math.min(5, Math.max(1, Math.round(input.rating))),
    kind: input.kind,
    summary: summarizeMarkdown(body),
    createdAt: new Date().toISOString(),
    body,
  }
  const index = readIndex()
  index.reviews.push(review)
  writeIndex(index)
  return toReview(review)
}

/** 读取评论正文。 */
export async function readReviewBody(id: string): Promise<string> {
  await delay()
  const review = readIndex().reviews.find((item) => item.id === id)
  if (!review) throw new Error('评论不存在或已被删除')
  return review.body
}

/** 删除单条协作记录（浏览器端没有正文文件，直接删索引项）。 */
export async function removeActivity(kind: ActivityKind, id: string): Promise<void> {
  await delay()
  const index = readIndex()

  if (kind === 'memo') {
    if (!index.memos.some((item) => item.id === id)) throw new Error('备忘录不存在或已被删除')
    index.memos = index.memos.filter((item) => item.id !== id)
  } else if (kind === 'review') {
    if (!index.reviews.some((item) => item.id === id)) throw new Error('评论不存在或已被删除')
    index.reviews = index.reviews.filter((item) => item.id !== id)
  } else {
    if (!index.submissions.some((item) => item.id === id)) {
      throw new Error('提交记录不存在或已被删除')
    }
    index.submissions = index.submissions.filter((item) => item.id !== id)
  }

  writeIndex(index)
}
