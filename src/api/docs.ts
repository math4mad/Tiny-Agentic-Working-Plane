/**
 * API 文档页签与设置入口的客户端契约层（仅桌面端）。
 */
import { callBackend } from '@/lib/backend'
import { DOCS_API, type DocsInfo } from '@/shared/docsApi'

/** 读取本地 API 文档静态服务状态；浏览器预览返回 null。 */
export async function fetchDocsInfo(): Promise<DocsInfo | null> {
  return callBackend<DocsInfo>(DOCS_API.info, {})
}
