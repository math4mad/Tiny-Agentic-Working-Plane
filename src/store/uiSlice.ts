import { createSlice, type PayloadAction } from '@reduxjs/toolkit'

/**
 * 界面内部状态（Redux）。
 *
 * 只放「跨组件共享、但不来自服务端」的状态：主题偏好与字号偏好。
 * 任务数据属于服务端状态，由 React Query 管理，绝不进入这里。
 */

/** 主题偏好：跟随系统，或强制亮色 / 暗色。 */
export type ThemePreference = 'system' | 'light' | 'dark'

/** 界面文字档位；只影响字号令牌，不改变布局间距。 */
export type TextScale = 'default' | 'large'

/** Redux 中 `ui` 切片的形状。 */
export interface UiState {
  theme: ThemePreference
  textScale: TextScale
}

const THEME_STORAGE_KEY = 'working-plane.theme'
const TEXT_SCALE_STORAGE_KEY = 'working-plane.text-scale'

/** 从 localStorage 读取主题偏好，非法值回退为跟随系统。 */
export function loadThemePreference(): ThemePreference {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY)
    return stored === 'light' || stored === 'dark' || stored === 'system' ? stored : 'system'
  } catch {
    return 'system'
  }
}

/** 从 localStorage 读取字号偏好。 */
export function loadTextScale(): TextScale {
  try {
    return localStorage.getItem(TEXT_SCALE_STORAGE_KEY) === 'large' ? 'large' : 'default'
  } catch {
    return 'default'
  }
}

/** 持久化主题偏好；存储不可用时静默忽略。 */
export function persistThemePreference(theme: ThemePreference): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme)
  } catch {
    // 忽略存储异常。
  }
}

/** 持久化字号偏好。 */
export function persistTextScale(scale: TextScale): void {
  try {
    localStorage.setItem(TEXT_SCALE_STORAGE_KEY, scale)
  } catch {
    // 忽略存储异常。
  }
}

const initialState: UiState = {
  theme: loadThemePreference(),
  textScale: loadTextScale(),
}

export const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    /** 切换主题偏好。 */
    themeChanged(state, action: PayloadAction<ThemePreference>) {
      state.theme = action.payload
    },
    /** 切换字号档位。 */
    textScaleChanged(state, action: PayloadAction<TextScale>) {
      state.textScale = action.payload
    },
  },
})

export const uiActions = uiSlice.actions
export const uiReducer = uiSlice.reducer
