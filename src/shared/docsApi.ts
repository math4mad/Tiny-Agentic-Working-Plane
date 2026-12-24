/**
 * API 文档静态站点的共享契约：前端通过 `docs:info` 获取本地静态服务地址与目录状态。
 */

/** 后端 API 方法名。 */
export const DOCS_API = {
  info: 'docs:info',
} as const

/** TypeDoc 静态站点与本地服务状态。 */
export interface DocsInfo {
  /** 是否找到静态入口且本地服务正在运行。 */
  available: boolean
  /** 静态站点 base URL；不可用时为 null。 */
  url: string | null
  /** 命中的文档目录；未生成时为预期的默认目录。 */
  dir: string
  /** index.html 的更新时间（ISO 时间）。 */
  updatedAt: string | null
  /** 本地静态服务端口。 */
  port: number | null
  /** 本地静态服务是否已启动。 */
  serving: boolean
  /** 服务启动失败时的错误信息。 */
  error: string | null
}
