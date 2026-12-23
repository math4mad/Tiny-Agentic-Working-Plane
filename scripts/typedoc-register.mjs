/**
 * 为 TypeDoc 注册 ESM 解析钩子。
 *
 * 应用本身使用 TypeScript 7（不导出编译器 API），而 TypeDoc 0.28 依赖
 * TypeScript 6 的 JS 编译器 API。钩子只把 TypeDoc 进程内的 `typescript`
 * 重定向到 `typescript-docs` 别名依赖，应用编译不受影响。
 */
import { register } from 'node:module'

register('./typedoc-loader.mjs', import.meta.url)
