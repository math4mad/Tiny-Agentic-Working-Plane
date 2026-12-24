/**
 * Task Card 的稳定 URI 与 Markdown 链接。
 *
 * 当前格式：`workingplane://workspace/<workspaceId>/task/<taskId>`
 * 环节格式：`workingplane://workspace/<workspaceId>/task/<taskId>/<memo|submission|review>/<id>`
 * 旧格式：`workingplane://task/<taskId>`（解析时仍兼容）
 */
import type { Task } from '@/domain/task'

/** 任务 URI 的协议名。 */
export const TASK_URI_SCHEME = 'workingplane'

/** 解析结果：旧格式没有 workspaceId；可选环节段。 */
export interface ParsedTaskUri {
  workspaceId: string | null
  taskId: string
  /** 备忘录 / 提交 / 评论的 id。 */
  activity: { kind: 'memo' | 'submission' | 'review'; id: string } | null
}

const WORKSPACE_URI_PATTERN =
  /^workingplane:\/\/workspace\/([^/?#]+)\/task\/([^/?#]+)(?:\/(memo|submission|review)\/([^/?#]+))?$/
const LEGACY_URI_PATTERN = /^workingplane:\/\/task\/([^/?#]+)$/

/** 生成带工作区段的任务 URI。 */
export function taskUri(workspaceId: string, id: string): string {
  return `${TASK_URI_SCHEME}://workspace/${encodeURIComponent(workspaceId)}/task/${encodeURIComponent(id)}`
}

/** 生成 Markdown 链接：`[标题](workingplane://workspace/<workspaceId>/task/<id>)`。 */
export function taskMarkdownLink(task: Task, workspaceId: string): string {
  return `[${task.title}](${taskUri(workspaceId, task.id)})`
}

/** 解析任务 URI；兼容旧的 `workingplane://task/<id>` 与环节 URI。 */
export function parseTaskUri(uri: string): ParsedTaskUri | null {
  const normalized = uri.trim()
  const workspaceMatch = WORKSPACE_URI_PATTERN.exec(normalized)
  if (workspaceMatch !== null) {
    return {
      workspaceId: decodeURIComponent(workspaceMatch[1]),
      taskId: decodeURIComponent(workspaceMatch[2]),
      activity:
        workspaceMatch[3] !== undefined && workspaceMatch[4] !== undefined
          ? {
              kind: workspaceMatch[3] as 'memo' | 'submission' | 'review',
              id: decodeURIComponent(workspaceMatch[4]),
            }
          : null,
    }
  }

  const legacyMatch = LEGACY_URI_PATTERN.exec(normalized)
  return legacyMatch === null
    ? null
    : {
        workspaceId: null,
        taskId: decodeURIComponent(legacyMatch[1]),
        activity: null,
      }
}

/** 复制文本；Clipboard API 不可用时回退到隐藏 textarea。 */
export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    try {
      const area = document.createElement('textarea')
      area.value = text
      area.setAttribute('readonly', '')
      area.style.position = 'fixed'
      area.style.opacity = '0'
      document.body.appendChild(area)
      area.select()
      const ok = document.execCommand('copy')
      document.body.removeChild(area)
      return ok
    } catch {
      return false
    }
  }
}
