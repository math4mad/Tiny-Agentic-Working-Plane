import { createSlice, type PayloadAction } from '@reduxjs/toolkit'
import type { Lang } from '@/i18n/translations'

/**
 * 界面内部状态（Redux）。
 *
 * 只放跨组件共享的界面偏好：主题、配色、字号、对比度、语言与设置面板开关。
 * 任务实体在 `todoSlice`，这里不保存任何任务数据。
 */

/** 主题偏好：跟随系统，或强制亮色 / 暗色。 */
export type ThemePreference = 'system' | 'light' | 'dark'

/** 语言偏好：跟随系统，或强制英文 / 中文。 */
export type LanguageMode = 'system' | Lang

/** 配色方案：参照 Tiny-Todo 的四套调色板，默认暖沙。 */
export type PalettePreference = 'sand' | 'blue' | 'ocean' | 'ember'

/** 界面文字档位；只影响根字号，不改变布局间距。 */
export type TextScale = 'default' | 'large' | 'xlarge'

/** 对比度档位：标准或高对比。 */
export type ContrastPreference = 'standard' | 'high'

/** 设置面板的分区 id；新增配置分区时在这里扩展。 */
export type SettingsSectionId = 'appearance' | 'language' | 'workspace' | 'agent' | 'resident' | 'docs'

/** Redux 中 `ui` 切片的形状。 */
export interface UiState {
  theme: ThemePreference
  palette: PalettePreference
  textScale: TextScale
  contrast: ContrastPreference
  /** 界面语言：跟随系统或强制中文 / 英文。 */
  language: LanguageMode
  /** 设置面板是否打开；不持久化，刷新后默认关闭。 */
  settingsOpen: boolean
  /** 设置面板当前分区；重新打开时停留在上一次查看的分区。 */
  settingsSection: SettingsSectionId
}

const THEME_STORAGE_KEY = 'working-plane.theme'
const PALETTE_STORAGE_KEY = 'working-plane.palette'
const TEXT_SCALE_STORAGE_KEY = 'working-plane.text-scale'
const CONTRAST_STORAGE_KEY = 'working-plane.contrast'
const LANGUAGE_STORAGE_KEY = 'working-plane.language'

const PALETTES: readonly PalettePreference[] = ['sand', 'blue', 'ocean', 'ember']
const TEXT_SCALES: readonly TextScale[] = ['default', 'large', 'xlarge']

/** 从 localStorage 读取主题偏好，非法值回退为跟随系统。 */
export function loadThemePreference(): ThemePreference {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY)
    return stored === 'light' || stored === 'dark' || stored === 'system' ? stored : 'system'
  } catch {
    return 'system'
  }
}

/** 从 localStorage 读取配色偏好，默认暖沙（与 Tiny-Todo 一致）。 */
export function loadPalettePreference(): PalettePreference {
  try {
    const stored = localStorage.getItem(PALETTE_STORAGE_KEY)
    return PALETTES.includes(stored as PalettePreference)
      ? (stored as PalettePreference)
      : 'sand'
  } catch {
    return 'sand'
  }
}

/** 从 localStorage 读取字号偏好。 */
export function loadTextScale(): TextScale {
  try {
    const stored = localStorage.getItem(TEXT_SCALE_STORAGE_KEY)
    return TEXT_SCALES.includes(stored as TextScale) ? (stored as TextScale) : 'default'
  } catch {
    return 'default'
  }
}

/** 从 localStorage 读取对比度偏好。 */
export function loadContrastPreference(): ContrastPreference {
  try {
    return localStorage.getItem(CONTRAST_STORAGE_KEY) === 'high' ? 'high' : 'standard'
  } catch {
    return 'standard'
  }
}

/** 从 localStorage 读取语言偏好，默认跟随系统。 */
export function loadLanguagePreference(): LanguageMode {
  try {
    const stored = localStorage.getItem(LANGUAGE_STORAGE_KEY)
    return stored === 'en' || stored === 'zh' || stored === 'system' ? stored : 'system'
  } catch {
    return 'system'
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

/** 持久化配色偏好。 */
export function persistPalettePreference(palette: PalettePreference): void {
  try {
    localStorage.setItem(PALETTE_STORAGE_KEY, palette)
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

/** 持久化对比度偏好。 */
export function persistContrastPreference(contrast: ContrastPreference): void {
  try {
    localStorage.setItem(CONTRAST_STORAGE_KEY, contrast)
  } catch {
    // 忽略存储异常。
  }
}

/** 持久化语言偏好。 */
export function persistLanguagePreference(language: LanguageMode): void {
  try {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, language)
  } catch {
    // 忽略存储异常。
  }
}

const initialState: UiState = {
  theme: loadThemePreference(),
  palette: loadPalettePreference(),
  textScale: loadTextScale(),
  contrast: loadContrastPreference(),
  language: loadLanguagePreference(),
  settingsOpen: false,
  settingsSection: 'appearance',
}

export const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    /** 切换主题偏好。 */
    themeChanged(state, action: PayloadAction<ThemePreference>) {
      state.theme = action.payload
    },
    /** 切换配色方案。 */
    paletteChanged(state, action: PayloadAction<PalettePreference>) {
      state.palette = action.payload
    },
    /** 切换字号档位。 */
    textScaleChanged(state, action: PayloadAction<TextScale>) {
      state.textScale = action.payload
    },
    /** 切换对比度档位。 */
    contrastChanged(state, action: PayloadAction<ContrastPreference>) {
      state.contrast = action.payload
    },
    /** 切换界面语言偏好。 */
    languageChanged(state, action: PayloadAction<LanguageMode>) {
      state.language = action.payload
    },
    /** 打开设置面板；可同时指定要展示的分区。 */
    settingsOpened(state, action: PayloadAction<SettingsSectionId | undefined>) {
      state.settingsOpen = true
      if (action.payload !== undefined) state.settingsSection = action.payload
    },
    /** 关闭设置面板。 */
    settingsClosed(state) {
      state.settingsOpen = false
    },
    /** 切换设置面板当前分区。 */
    settingsSectionChanged(state, action: PayloadAction<SettingsSectionId>) {
      state.settingsSection = action.payload
    },
  },
})

export const uiActions = uiSlice.actions
export const uiReducer = uiSlice.reducer
