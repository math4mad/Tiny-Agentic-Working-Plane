/**
 * 页面到 TinyJS 后端的桥。
 *
 * - 桌面应用内：`window.tiny.api.call` 直接调用 `backend/api.ts` 的处理器；
 * - 普通浏览器（`pnpm dev`）：返回 null，调用方回退到浏览器本地实现。
 */
import type { TinyApiBridge } from '@/types/tiny'

/** 桌面运行时提供的 api 桥；浏览器中为 undefined。 */
const bridge: TinyApiBridge | undefined =
  typeof window === 'undefined' ? undefined : window.tiny?.api

/** 当前是否运行在带后端的 TinyJS 桌面环境。 */
export const hasDesktopBackend = bridge !== undefined

/**
 * 调用后端方法；没有后端时返回 null，让调用方决定回退行为。
 */
export async function callBackend<T>(method: string, params?: unknown): Promise<T | null> {
  if (!bridge) return null
  return bridge.call<T>(method, params)
}

/**
 * 订阅后端推送的事件；浏览器预览或运行时不支持事件桥时返回空取消函数。
 */
export function onBackendEvent(
  event: string,
  handler: (payload: unknown) => void,
): () => void {
  if (!bridge || typeof bridge.on !== 'function') return () => undefined
  try {
    const dispose = bridge.on(event, handler)
    return typeof dispose === 'function' ? dispose : () => undefined
  } catch {
    return () => undefined
  }
}
