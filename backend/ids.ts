/**
 * 后端 id 生成：32 位十六进制字符串，等价于去掉连字符的 UUID。
 *
 * 只依赖 WebCrypto 的 `getRandomValues`，在 txiki.js 与 Node 下都可用。
 */
export function makeId(): string {
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  return [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}
