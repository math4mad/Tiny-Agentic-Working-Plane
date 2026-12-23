/**
 * 全局样式工具：仅提供 shadcn/ui 约定的 `cn`。
 */
import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

/** 合并条件类名并消解 Tailwind 冲突（shadcn/ui 约定）。 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
