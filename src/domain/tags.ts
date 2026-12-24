/**
 * 默认标签集。
 *
 * 标签仍是任务上的字符串数组，这里只提供展示元数据（emoji + 颜色），
 * 便于侧栏 TAGS 与任务卡使用统一的视觉语言。
 */
export interface TagMeta {
  name: string
  emoji: string
  /** 侧栏圆点颜色（Tailwind 背景类）。 */
  dotClass: string
}

/** Stage 9 规定的默认标签。 */
export const DEFAULT_TAGS: TagMeta[] = [
  { name: 'Research', emoji: '💻', dotClass: 'bg-violet-500' },
  { name: 'Feature', emoji: '✨', dotClass: 'bg-purple-500' },
  { name: 'Fix-Bug', emoji: '🔥', dotClass: 'bg-red-500' },
  { name: 'Refactor', emoji: '♻️', dotClass: 'bg-emerald-500' },
  { name: 'Performance', emoji: '⚡', dotClass: 'bg-amber-500' },
  { name: 'Test', emoji: '✅', dotClass: 'bg-indigo-500' },
  { name: 'Design', emoji: '🎨', dotClass: 'bg-pink-500' },
]

/** 默认标签名集合，用于校验与建议。 */
export const DEFAULT_TAG_NAMES = DEFAULT_TAGS.map((tag) => tag.name)

/** 按名称取标签元数据；自定义标签返回 null。 */
export function tagMeta(name: string): TagMeta | null {
  return DEFAULT_TAGS.find((tag) => tag.name.toLowerCase() === name.toLowerCase()) ?? null
}

/** 规范化用户输入：去首尾空格、压缩空格、限制 24 字符。 */
export function normalizeTag(input: string): string {
  return input.trim().replace(/\s+/g, ' ').slice(0, 24)
}
