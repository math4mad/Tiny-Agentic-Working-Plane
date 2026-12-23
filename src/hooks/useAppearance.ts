/**
 * 外观偏好副作用：把 Redux 中的主题与字号同步到 `<html>` 与 localStorage。
 *
 * 选择「跟随系统」时监听系统主题变化，切换立即生效。
 */
import { useEffect } from 'react'
import { useAppSelector } from '@/store/hooks'
import { persistTextScale, persistThemePreference } from '@/store/uiSlice'

/** 监听主题与字号偏好并应用到文档根节点。 */
export function useAppearance(): void {
  const theme = useAppSelector((state) => state.ui.theme)
  const textScale = useAppSelector((state) => state.ui.textScale)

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
    document.documentElement.dataset.textScale = textScale
    persistTextScale(textScale)
  }, [textScale])
}
