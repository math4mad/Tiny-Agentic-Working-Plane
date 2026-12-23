/**
 * 页面侧可用的 TinyJS 原生桥（仅声明本项目用到的成员）。
 *
 * 在普通浏览器里 `window.tiny` 不存在，前端会回退到 localStorage 实现。
 */
export interface TinyApiBridge {
  call<T>(method: string, params?: unknown): Promise<T>
}

declare global {
  interface Window {
    tiny?: {
      api: TinyApiBridge
    }
  }
}
