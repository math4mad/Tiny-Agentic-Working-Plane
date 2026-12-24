/**
 * 协作记录服务：备忘录、提交记录、评论的持久化。
 *
 * 存储布局（应用数据目录）：
 *   task-activity.json   元数据索引（标题 / 摘要 / 参与者 / 时间）
 *   Memo/<id>.md         备忘录正文
 *   Review/<id>.md       详细评论正文
 *
 * 写操作串行执行，避免页面与 Agent 同时写入时互相覆盖。
 */
import {
  summarizeMarkdown,
  type ActivityKind,
  type Memo,
  type Review,
  type ReviewKind,
  type Submission,
  type TaskActivity,
} from '../src/domain/activity'
import type {
  MemoCreateInput,
  MemoUpdateInput,
  ReviewCreateInput,
  SubmissionCreateInput,
} from '../src/shared/activityApi'
import { makeId } from './ids'
import { storagePaths } from './storage'

/** 索引中的备忘录：记录正文文件。 */
export interface StoredMemo extends Memo {
  file: string
}

/** 索引中的评论：简短评论内联正文，详细评论记录文件。 */
export interface StoredReview extends Review {
  body: string | null
  file: string | null
}

/** 索引文件结构。 */
interface ActivityIndex {
  memos: StoredMemo[]
  submissions: Submission[]
  reviews: StoredReview[]
}

const INDEX_FILE = 'task-activity.json'
const MEMO_DIR = 'Memo'
const REVIEW_DIR = 'Review'

let queue: Promise<unknown> = Promise.resolve()

/** 串行执行写操作。 */
function enqueue<T>(job: () => Promise<T>): Promise<T> {
  const run = queue.then(job, job)
  queue = run.catch(() => undefined)
  return run
}

/** 当前数据目录；未初始化时抛错。 */
function dataDir(): string {
  const { dataDir: dir } = storagePaths()
  if (dir.length === 0) throw new Error('存储尚未初始化')
  return dir
}

/** 索引文件路径。 */
function indexPath(): string {
  return `${dataDir()}/${INDEX_FILE}`
}

/** 正文文件路径。 */
function bodyPath(folder: string, id: string): string {
  return `${dataDir()}/${folder}/${id}.md`
}

/** 解码文本文件。 */
async function readText(path: string): Promise<string> {
  const bytes = await tjs.readFile(path)
  return new TextDecoder().decode(bytes)
}

/** 判断记录是否属于可识别的形状。 */
function isStoredMemo(value: unknown): value is StoredMemo {
  const item = value as Partial<StoredMemo> | null
  return (
    item !== null &&
    typeof item === 'object' &&
    typeof item.id === 'string' &&
    typeof item.taskId === 'string' &&
    typeof item.title === 'string' &&
    typeof item.file === 'string'
  )
}

/** 判断提交记录是否可识别。 */
function isStoredSubmission(value: unknown): value is Submission {
  const item = value as Partial<Submission> | null
  return (
    item !== null &&
    typeof item === 'object' &&
    typeof item.id === 'string' &&
    typeof item.taskId === 'string' &&
    typeof item.createdAt === 'string'
  )
}

/** 判断评论是否可识别。 */
function isStoredReview(value: unknown): value is StoredReview {
  const item = value as Partial<StoredReview> | null
  return (
    item !== null &&
    typeof item === 'object' &&
    typeof item.id === 'string' &&
    typeof item.taskId === 'string' &&
    typeof item.kind === 'string' &&
    typeof item.createdAt === 'string'
  )
}

/** 读取索引；文件缺失或损坏时返回空集合。 */
async function readIndex(): Promise<ActivityIndex> {
  try {
    const parsed = JSON.parse(await readText(indexPath())) as Partial<ActivityIndex>
    return {
      memos: Array.isArray(parsed.memos) ? parsed.memos.filter(isStoredMemo) : [],
      submissions: Array.isArray(parsed.submissions)
        ? parsed.submissions.filter(isStoredSubmission)
        : [],
      reviews: Array.isArray(parsed.reviews) ? parsed.reviews.filter(isStoredReview) : [],
    }
  } catch {
    return { memos: [], submissions: [], reviews: [] }
  }
}

/** 整体写回索引。 */
async function writeIndex(index: ActivityIndex): Promise<void> {
  await tjs.writeFile(indexPath(), JSON.stringify(index, null, 2))
}

/** 转成对外形状：去掉内部文件字段与内联正文。 */
function toMemo(stored: StoredMemo): Memo {
  const { file: _file, ...memo } = stored
  void _file
  return memo
}

/** 转成对外形状：评论只保留摘要。 */
function toReview(stored: StoredReview): Review {
  const { body: _body, file: _file, ...review } = stored
  void _body
  void _file
  return review
}

/** 任务的全部协作记录（按时间升序）。 */
export async function listActivity(taskId: string): Promise<TaskActivity> {
  const index = await readIndex()
  const byTime = <T extends { createdAt: string }>(items: T[]): T[] =>
    [...items].sort((a, b) => a.createdAt.localeCompare(b.createdAt))

  return {
    memos: byTime(index.memos.filter((memo) => memo.taskId === taskId)).map(toMemo),
    submissions: byTime(index.submissions.filter((item) => item.taskId === taskId)),
    reviews: byTime(index.reviews.filter((item) => item.taskId === taskId)).map(toReview),
  }
}

/** 全量协作记录快照（含正文路径），供上下文地图重建使用。 */
export async function activitySnapshot(): Promise<{
  memos: StoredMemo[]
  reviews: StoredReview[]
  submissions: Submission[]
}> {
  const index = await readIndex()
  return { memos: index.memos, reviews: index.reviews, submissions: index.submissions }
}

/** 新建备忘录：正文写入 Memo 文件夹。 */
export async function createMemo(input: MemoCreateInput): Promise<Memo> {
  const title = input.title.trim()
  const body = input.body.trim()
  if (title.length === 0) throw new Error('备忘录标题不能为空')
  if (body.length === 0) throw new Error('备忘录内容不能为空')

  return enqueue(async () => {
    const id = makeId()
    const now = new Date().toISOString()
    const file = `${MEMO_DIR}/${id}.md`
    await tjs.makeDir(`${dataDir()}/${MEMO_DIR}`, { recursive: true })
    await tjs.writeFile(bodyPath(MEMO_DIR, id), body)

    const stored: StoredMemo = {
      id,
      taskId: input.taskId,
      title,
      summary: summarizeMarkdown(body),
      actor: input.actor,
      createdAt: now,
      updatedAt: now,
      file,
    }
    const index = await readIndex()
    index.memos.push(stored)
    await writeIndex(index)
    return toMemo(stored)
  })
}

/** 更新备忘录标题与正文。 */
export async function updateMemo(input: MemoUpdateInput): Promise<Memo> {
  const title = input.title.trim()
  const body = input.body.trim()
  if (title.length === 0) throw new Error('备忘录标题不能为空')
  if (body.length === 0) throw new Error('备忘录内容不能为空')

  return enqueue(async () => {
    const index = await readIndex()
    const current = index.memos.find((memo) => memo.id === input.id)
    if (!current) throw new Error('备忘录不存在或已被删除')

    await tjs.writeFile(bodyPath(MEMO_DIR, current.id), body)
    current.title = title
    current.summary = summarizeMarkdown(body)
    current.updatedAt = new Date().toISOString()
    await writeIndex(index)
    return toMemo(current)
  })
}

/** 读取备忘录正文（URI 加载入口）。 */
export async function readMemoBody(id: string): Promise<string> {
  const index = await readIndex()
  const memo = index.memos.find((item) => item.id === id)
  if (!memo) throw new Error('备忘录不存在或已被删除')
  return readText(bodyPath(MEMO_DIR, memo.id))
}

/** 新增提交记录。 */
export async function createSubmission(input: SubmissionCreateInput): Promise<Submission> {
  if (input.actor.name.trim().length === 0) throw new Error('请填写提交人')

  return enqueue(async () => {
    const submission: Submission = {
      id: makeId(),
      taskId: input.taskId,
      actor: input.actor,
      hash: input.hash.trim(),
      machine: input.machine.trim(),
      note: input.note.trim(),
      createdAt: new Date().toISOString(),
    }
    const index = await readIndex()
    index.submissions.push(submission)
    await writeIndex(index)
    return submission
  })
}

/** 新增评论：详细评论写入 Review 文件夹。 */
export async function createReview(input: ReviewCreateInput): Promise<Review> {
  const body = input.body.trim()
  if (body.length === 0) throw new Error('评论内容不能为空')
  const rating = Math.min(5, Math.max(1, Math.round(input.rating)))
  const kind: ReviewKind = input.kind

  return enqueue(async () => {
    const id = makeId()
    const now = new Date().toISOString()
    let file: string | null = null
    if (kind === 'detail') {
      file = `${REVIEW_DIR}/${id}.md`
      await tjs.makeDir(`${dataDir()}/${REVIEW_DIR}`, { recursive: true })
      await tjs.writeFile(bodyPath(REVIEW_DIR, id), body)
    }

    const stored: StoredReview = {
      id,
      taskId: input.taskId,
      actor: input.actor,
      rating,
      kind,
      summary: summarizeMarkdown(body),
      createdAt: now,
      body: kind === 'short' ? body : null,
      file,
    }
    const index = await readIndex()
    index.reviews.push(stored)
    await writeIndex(index)
    return toReview(stored)
  })
}

/** 读取评论正文：简短评论内联，详细评论读文件。 */
export async function readReviewBody(id: string): Promise<string> {
  const index = await readIndex()
  const review = index.reviews.find((item) => item.id === id)
  if (!review) throw new Error('评论不存在或已被删除')
  if (review.file === null) return review.body ?? review.summary
  return readText(bodyPath(REVIEW_DIR, review.id))
}

/** 删除正文文件；文件不存在时忽略。 */
async function removeFile(relative: string): Promise<void> {
  try {
    await tjs.remove(`${dataDir()}/${relative}`)
  } catch {
    // 文件已被手动删除时保持幂等。
  }
}

/** 删除单条协作记录，并清理对应的正文文件。 */
export async function deleteActivity(kind: ActivityKind, id: string): Promise<void> {
  return enqueue(async () => {
    const index = await readIndex()

    if (kind === 'memo') {
      const memo = index.memos.find((item) => item.id === id)
      if (!memo) throw new Error('备忘录不存在或已被删除')
      await removeFile(memo.file)
      index.memos = index.memos.filter((item) => item.id !== id)
    } else if (kind === 'review') {
      const review = index.reviews.find((item) => item.id === id)
      if (!review) throw new Error('评论不存在或已被删除')
      if (review.file !== null) await removeFile(review.file)
      index.reviews = index.reviews.filter((item) => item.id !== id)
    } else {
      const exists = index.submissions.some((item) => item.id === id)
      if (!exists) throw new Error('提交记录不存在或已被删除')
      index.submissions = index.submissions.filter((item) => item.id !== id)
    }

    await writeIndex(index)
  })
}

/** 删除某个任务的全部协作记录；任务删除时联动调用。 */
export async function deleteActivityForTask(taskId: string): Promise<void> {
  return enqueue(async () => {
    const index = await readIndex()
    const memos = index.memos.filter((item) => item.taskId === taskId)
    const reviews = index.reviews.filter((item) => item.taskId === taskId)
    const submissions = index.submissions.filter((item) => item.taskId === taskId)
    if (memos.length === 0 && reviews.length === 0 && submissions.length === 0) return

    for (const memo of memos) await removeFile(memo.file)
    for (const review of reviews) {
      if (review.file !== null) await removeFile(review.file)
    }

    index.memos = index.memos.filter((item) => item.taskId !== taskId)
    index.reviews = index.reviews.filter((item) => item.taskId !== taskId)
    index.submissions = index.submissions.filter((item) => item.taskId !== taskId)
    await writeIndex(index)
  })
}

/** 启动时准备索引与两个正文目录。 */
export async function initActivity(app: TinyApp): Promise<void> {
  const { data } = await app.paths()
  await tjs.makeDir(data, { recursive: true })
  await tjs.makeDir(`${data}/${MEMO_DIR}`, { recursive: true })
  await tjs.makeDir(`${data}/${REVIEW_DIR}`, { recursive: true })
  try {
    await tjs.stat(`${data}/${INDEX_FILE}`)
  } catch {
    await tjs.writeFile(`${data}/${INDEX_FILE}`, JSON.stringify({ memos: [], submissions: [], reviews: [] }))
  }
}
