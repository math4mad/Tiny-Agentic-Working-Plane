// FP: fp-ts (Either) - 解析与校验自然语言日期，失败时返回可读错误。
import * as E from 'fp-ts/Either'
import type { Lang } from '../i18n/translations'

/** ISO 日历日期（`yyyy-mm-dd`）。本项目所有“日期”都不带时间与时区。 */
export type IsoDate = string

/** 日期解析失败时的可读错误信息。 */
export type DateParseError = string

/** 数字补零到两位。 */
const pad2 = (value: number): string => String(value).padStart(2, '0')

/** 把本地时间对象格式化为 ISO 日历日期。 */
export function toIsoDate(date: Date): IsoDate {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

/** 把 ISO 日历日期还原为本地正午时间，避开夏令时边界。 */
export function fromIsoDate(iso: IsoDate): Date {
  const [year, month, day] = iso.split('-').map(Number)
  return new Date(year, month - 1, day, 12, 0, 0, 0)
}

/** 返回今天（或给定时刻）的 ISO 日历日期。 */
export function todayIso(now: Date = new Date()): IsoDate {
  return toIsoDate(now)
}

/** 在 ISO 日期上加减天数。 */
export function addDays(iso: IsoDate, days: number): IsoDate {
  const date = fromIsoDate(iso)
  date.setDate(date.getDate() + days)
  return toIsoDate(date)
}

/** 判断字符串是否为合法的 ISO 日历日期（如 `2026-02-30` 视为不合法）。 */
export function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = fromIsoDate(value)
  return toIsoDate(date) === value
}

/** 比较两个 ISO 日期，返回负数 / 0 / 正数。 */
export function compareIso(a: IsoDate, b: IsoDate): number {
  return a < b ? -1 : a > b ? 1 : 0
}

/** 中文与英文星期别名。 */
const WEEKDAY_ALIASES: Record<string, number> = {
  日: 0,
  天: 0,
  一: 1,
  二: 2,
  三: 3,
  四: 4,
  五: 5,
  六: 6,
  sunday: 0,
  monday: 1,
  tuesday: 2,
  wednesday: 3,
  thursday: 4,
  friday: 5,
  saturday: 6,
}

/** 计算“下一个指定星期几”的 ISO 日期（今天匹配时返回今天）。 */
function nextWeekday(now: Date, weekday: number): IsoDate {
  const base = fromIsoDate(todayIso(now))
  const delta = (weekday - base.getDay() + 7) % 7
  return addDays(todayIso(now), delta)
}

/** 解析 `下周一` / `下下周五` 这类相对周表达。 */
function parseNextWeek(now: Date, prefix: string, weekdayLabel: string): IsoDate | null {
  const weekday = WEEKDAY_ALIASES[weekdayLabel]
  if (weekday === undefined) return null
  const weeks = prefix === '下下' ? 2 : 1
  return addDays(nextWeekday(now, weekday), weeks * 7)
}

/**
 * 解析快速添加输入中的日期片段。
 *
 * 支持：`今天`/`明天`/`后天`、`周一`~`周日`、`下周一`、`3 天后`、`2026-01-31`、
 * `1/31`、`1月31日` 以及对应的英文写法；空字符串表示“没有日期”。
 */
export function parseDueDate(
  input: string,
  now: Date = new Date(),
): E.Either<DateParseError, IsoDate | null> {
  const raw = input.trim()
  if (raw === '') return E.right(null)

  const text = raw.toLowerCase()
  const today = todayIso(now)

  const relativeDays: Record<string, number> = {
    today: 0,
    今天: 0,
    tomorrow: 1,
    明天: 1,
    后天: 2,
  }
  if (text in relativeDays) return E.right(addDays(today, relativeDays[text]))

  const inDays = /^(\d+)\s*(?:天|日)\s*(?:后|以后|之后)$/.exec(text)
  if (inDays) return E.right(addDays(today, Number(inDays[1])))

  const weekPattern = /^(下下|下)?(?:周|星期|礼拜)([一二三四五六日天])$/.exec(raw)
  if (weekPattern) {
    const [, prefix, weekdayLabel] = weekPattern
    if (!prefix) return E.right(nextWeekday(now, WEEKDAY_ALIASES[weekdayLabel]))
    const iso = parseNextWeek(now, prefix, weekdayLabel)
    return iso ? E.right(iso) : E.left(`无法识别的日期：${raw}`)
  }

  const englishWeekday = /^(next\s+)?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)$/.exec(text)
  if (englishWeekday) {
    const weekday = WEEKDAY_ALIASES[englishWeekday[2]]
    return E.right(englishWeekday[1] ? addDays(nextWeekday(now, weekday), 7) : nextWeekday(now, weekday))
  }

  if (isIsoDate(raw)) return E.right(raw)

  const monthDay = /^(\d{1,2})\s*[/月]\s*(\d{1,2})\s*日?$/.exec(raw)
  if (monthDay) {
    const month = Number(monthDay[1])
    const day = Number(monthDay[2])
    const candidate = `${now.getFullYear()}-${pad2(month)}-${pad2(day)}`
    if (!isIsoDate(candidate)) return E.left(`无效的日期：${raw}`)
    // 已经过去的日子顺延到明年，符合“下一个 1/31”的直觉。
    return E.right(compareIso(candidate, today) < 0 ? addDays(candidate, 365) : candidate)
  }

  return E.left(`无法识别的日期：${raw}`)
}

/** 把 ISO 日期格式化为 Things 风格的短标签（中文：今天 / 明天 / 周四 / 2026年1月31日；英文：Today / Tomorrow / Thu / Jan 31, 2026）。 */
export function formatDueDate(
  iso: IsoDate,
  now: Date = new Date(),
  lang: Lang = 'zh',
): string {
  const today = todayIso(now)
  if (lang === 'en') {
    if (iso === today) return 'Today'
    if (iso === addDays(today, 1)) return 'Tomorrow'
    if (iso === addDays(today, -1)) return 'Yesterday'
  } else {
    if (iso === today) return '今天'
    if (iso === addDays(today, 1)) return '明天'
    if (iso === addDays(today, -1)) return '昨天'
  }

  const date = fromIsoDate(iso)
  const diffDays = Math.round((date.getTime() - fromIsoDate(today).getTime()) / 86_400_000)
  if (diffDays > 1 && diffDays < 7) {
    if (lang === 'en') return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][date.getDay()]
    return `周${'日一二三四五六'[date.getDay()]}`
  }
  if (lang === 'en') {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
    return `${months[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`
  }
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`
}
