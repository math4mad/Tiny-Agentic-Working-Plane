/**
 * Node ESM 解析钩子：把 `typescript` 重定向到 `typescript-docs` 别名依赖。
 */
export async function resolve(specifier, context, nextResolve) {
  if (specifier === 'typescript') {
    return nextResolve('typescript-docs', context)
  }
  return nextResolve(specifier, context)
}
