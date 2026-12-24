/**
 * 研究报告存储。
 *
 * 布局：`<workspace>/.agentworkingplane/Research/<id>.md`，索引在 `research.json`。
 * 报告不归属单个任务，可被任意备忘录 / 评论按 URI 或路径引用。
 */
import { summarizeMarkdown } from '../src/domain/activity'
import type { ResearchReport } from '../src/shared/workspaceApi'
import { makeId } from './ids'
import { storagePaths } from './storage'

/** 索引文件结构。 */
interface ResearchIndex {
  reports: ResearchReport[]
}

const INDEX_FILE = 'research.json'
const RESEARCH_DIR = 'Research'

let queue: Promise<unknown> = Promise.resolve()

/** 串行执行写操作。 */
function enqueue<T>(job: () => Promise<T>): Promise<T> {
  const run = queue.then(job, job)
  queue = run.catch(() => undefined)
  return run
}

/** 当前数据目录。 */
function dataDir(): string {
  const { dataDir: dir } = storagePaths()
  if (dir.length === 0) throw new Error('存储尚未初始化')
  return dir
}

/** 索引路径。 */
function indexPath(): string {
  return `${dataDir()}/${INDEX_FILE}`
}

/** 读取索引；缺失或损坏时返回空集合。 */
async function readIndex(): Promise<ResearchIndex> {
  try {
    const text = new TextDecoder().decode(await tjs.readFile(indexPath()))
    const parsed = JSON.parse(text) as Partial<ResearchIndex>
    return {
      reports: Array.isArray(parsed.reports)
        ? parsed.reports.filter(
            (item): item is ResearchReport =>
              typeof item === 'object' &&
              item !== null &&
              typeof item.id === 'string' &&
              typeof item.title === 'string' &&
              typeof item.file === 'string',
          )
        : [],
    }
  } catch {
    return { reports: [] }
  }
}

/** 整体写回索引。 */
async function writeIndex(index: ResearchIndex): Promise<void> {
  await tjs.writeFile(indexPath(), JSON.stringify(index, null, 2))
}

/** 全部研究报告（按时间倒序）。 */
export async function listResearch(): Promise<ResearchReport[]> {
  const index = await readIndex()
  return [...index.reports].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

/** 新建研究报告：正文写入 Research 文件夹。 */
export async function createResearch(input: { title: string; body: string }): Promise<ResearchReport> {
  const title = input.title.trim()
  const body = input.body.trim()
  if (title.length === 0) throw new Error('报告标题不能为空')
  if (body.length === 0) throw new Error('报告内容不能为空')

  return enqueue(async () => {
    const id = makeId()
    const file = `${RESEARCH_DIR}/${id}.md`
    await tjs.makeDir(`${dataDir()}/${RESEARCH_DIR}`, { recursive: true })
    await tjs.writeFile(`${dataDir()}/${file}`, body)

    const report: ResearchReport = {
      id,
      title,
      summary: summarizeMarkdown(body),
      file,
      createdAt: new Date().toISOString(),
    }
    const index = await readIndex()
    index.reports.push(report)
    await writeIndex(index)
    return report
  })
}

/** 读取报告正文。 */
export async function readResearchBody(id: string): Promise<string> {
  const index = await readIndex()
  const report = index.reports.find((item) => item.id === id)
  if (!report) throw new Error('研究报告不存在或已被删除')
  const bytes = await tjs.readFile(`${dataDir()}/${report.file}`)
  return new TextDecoder().decode(bytes)
}
