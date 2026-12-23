// FP: fp-ts (Either, Option) - 解析快速添加文本，日期不合法时按普通标题处理。
import * as E from 'fp-ts/Either'
import * as O from 'fp-ts/Option'
import { pipe } from 'fp-ts/function'
import { parseDueDate, type IsoDate } from './date'

/** 快速添加解析结果：标题 + 可选的到期日。 */
export interface QuickAddResult {
  title: string
  dueDate: IsoDate | null
}

/**
 * 从「标题 + 尾部日期」的输入中拆出日期。
 *
 * 例如 `整理周会纪要 明天` → `{ title: '整理周会纪要', dueDate: <明天> }`。
 * 若尾部不是可识别日期，则整段都当作标题。
 */
export function parseQuickAdd(input: string, now: Date = new Date()): QuickAddResult {
  const trimmed = input.trim()
  const tokens = trimmed.split(/\s+/)
  if (tokens.length === 0) return { title: '', dueDate: null }

  const candidates: Array<{ size: number; text: string }> = [
    { size: 2, text: tokens.slice(-2).join(' ') },
    { size: 1, text: tokens[tokens.length - 1] },
  ]

  for (const candidate of candidates) {
    if (candidate.size > tokens.length - 1) continue
    const parsed = parseDueDate(candidate.text, now)
    if (E.isLeft(parsed) || parsed.right === null) continue
    return {
      title: tokens.slice(0, tokens.length - candidate.size).join(' '),
      dueDate: parsed.right,
    }
  }

  const wholeAsDate = pipe(
    parseDueDate(trimmed, now),
    O.fromEither,
    O.chain(O.fromNullable),
    O.getOrElse((): IsoDate | null => null),
  )

  return { title: wholeAsDate ? '' : trimmed, dueDate: wholeAsDate }
}
