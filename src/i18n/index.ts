/**
 * i18n hook：从 Redux 读取语言偏好并返回 `t` / `tText` / locale。
 */
import { useCallback, useMemo } from 'react'
import { useAppSelector } from '@/store/hooks'
import {
  intlLocale,
  resolveLanguage,
  translate,
  translateText,
  type Lang,
  type MessageKey,
  type Vars,
} from './translations'

export * from './translations'

/** 静态文案翻译函数（key 必须是词典中收录的中文原文）。 */
export type TranslateFn = (key: MessageKey, vars?: Vars) => string

/** 动态文案翻译函数（用于领域元数据等字符串，缺失时回退原文）。 */
export type TranslateTextFn = (text: string, vars?: Vars) => string

/** 翻译器：当前语言、locale、静态 / 动态翻译函数。 */
export interface Translator {
  lang: Lang
  locale: string
  t: TranslateFn
  tText: TranslateTextFn
}

/** 读取当前语言偏好并返回翻译器。 */
export function useT(): Translator {
  const language = useAppSelector((state) => state.ui.language)
  const lang = resolveLanguage(language)
  const t = useCallback<TranslateFn>((key, vars) => translate(lang, key, vars), [lang])
  const tText = useCallback<TranslateTextFn>(
    (text, vars) => translateText(lang, text, vars),
    [lang],
  )
  return useMemo(
    () => ({ lang, locale: intlLocale(lang), t, tText }),
    [lang, t, tText],
  )
}
