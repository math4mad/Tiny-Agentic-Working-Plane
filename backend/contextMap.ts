/**
 * 上下文地图：把「任务笔记 / 备忘录 / 评论 / 研究报告」压成一份可渐进披露的索引。
 *
 * 输出写入 `<workspace>/.agentworkingplane/context-map.json`，只包含标题、摘要与
 * URI / 相对路径；正文仍留在各自文件里，Agent 先读索引、再按需加载。
 */
import { summarizeMarkdown } from '../src/domain/activity'
import type { ContextEntry, ContextMap } from '../src/shared/workspaceApi'
import { activitySnapshot } from './activity'
import { listResearch } from './research'
import { readTasks, storagePaths, workspaceInfo } from './storage'

/** 任务 URI。 */
function taskUri(workspaceId: string, taskId: string): string {
  return `workingplane://workspace/${encodeURIComponent(workspaceId)}/task/${encodeURIComponent(taskId)}`
}

/** 环节 URI。 */
function activityUri(
  workspaceId: string,
  taskId: string,
  kind: 'memo' | 'review',
  id: string,
): string {
  return `${taskUri(workspaceId, taskId)}/${kind}/${encodeURIComponent(id)}`
}

/** 研究报告 URI。 */
function researchUri(workspaceId: string, id: string): string {
  return `workingplane://workspace/${encodeURIComponent(workspaceId)}/research/${encodeURIComponent(id)}`
}

/** 重建上下文地图并落盘。 */
export async function rebuildContextMap(): Promise<ContextMap> {
  const [{ workspaceId }, tasks, activity, reports] = await Promise.all([
    workspaceInfo(),
    readTasks(),
    activitySnapshot(),
    listResearch(),
  ])

  const entries: ContextEntry[] = []

  for (const task of tasks) {
    if (task.notes.trim().length === 0) continue
    entries.push({
      id: `task:${task.id}`,
      kind: 'task-note',
      taskId: task.id,
      title: task.title,
      summary: summarizeMarkdown(task.notes, 100),
      uri: taskUri(workspaceId, task.id),
      path: 'tasks.json',
      updatedAt: task.createdAt,
    })
  }

  for (const memo of activity.memos) {
    entries.push({
      id: `memo:${memo.id}`,
      kind: 'memo',
      taskId: memo.taskId,
      title: memo.title,
      summary: memo.summary,
      uri: activityUri(workspaceId, memo.taskId, 'memo', memo.id),
      path: memo.file,
      updatedAt: memo.updatedAt,
    })
  }

  for (const review of activity.reviews) {
    entries.push({
      id: `review:${review.id}`,
      kind: 'review',
      taskId: review.taskId,
      title: `${review.actor.name} 的 ${review.rating} 分评论`,
      summary: review.summary,
      uri: activityUri(workspaceId, review.taskId, 'review', review.id),
      path: review.file,
      updatedAt: review.createdAt,
    })
  }

  for (const report of reports) {
    entries.push({
      id: `research:${report.id}`,
      kind: 'research',
      taskId: null,
      title: report.title,
      summary: report.summary,
      uri: researchUri(workspaceId, report.id),
      path: report.file,
      updatedAt: report.createdAt,
    })
  }

  entries.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))

  const context: ContextMap = {
    version: 1,
    generatedAt: new Date().toISOString(),
    entries,
  }
  await tjs.writeFile(
    `${storagePaths().dataDir}/context-map.json`,
    JSON.stringify(context, null, 2),
  )
  return context
}
