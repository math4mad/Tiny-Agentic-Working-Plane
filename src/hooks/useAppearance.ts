/**
 * 外观偏好副作用：把 Redux 中的主题、配色、字号与对比度同步到 `<html>` 与 localStorage。
 *
 * 选择「跟随系统」时监听系统主题变化，切换立即生效。
 */
import { useEffect } from 'react'
import { resolveLanguage } from '@/i18n/translations'
import { useAppSelector } from '@/store/hooks'
import {
  persistContrastPreference,
  persistLanguagePreference,
  persistPalettePreference,
  persistTextScale,
  persistThemePreference,
} from '@/store/uiSlice'

/** 监听外观偏好并应用到文档根节点。 */
export function useAppearance(): void {
  const theme = useAppSelector((state) => state.ui.theme)
  const palette = useAppSelector((state) => state.ui.palette)
  const textScale = useAppSelector((state) => state.ui.textScale)
  const contrast = useAppSelector((state) => state.ui.contrast)
  const language = useAppSelector((state) => state.ui.language)

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = (): void => {
      const dark = theme === 'dark' || (theme === 'system' && media.matches)
      document.documentElement.classList.toggle('dark', dark)
    }

    apply()
    persistThemePreference(theme)
    if (theme !== 'system') return

    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [theme])

  useEffect(() => {
    document.documentElement.dataset.palette = palette
    persistPalettePreference(palette)
  }, [palette])

  useEffect(() => {
    document.documentElement.dataset.textScale = textScale
    persistTextScale(textScale)
  }, [textScale])

  useEffect(() => {
    document.documentElement.dataset.contrast = contrast
    persistContrastPreference(contrast)
  }, [contrast])

  useEffect(() => {
    document.documentElement.lang = resolveLanguage(language)
    persistLanguagePreference(language)
  }, [language])
}
