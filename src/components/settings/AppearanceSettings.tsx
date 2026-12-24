/**
 * 外观设置：主题、配色、字号与对比度，全部写入 Redux，由 `useAppearance` 应用。
 */
import { Check, Monitor, Moon, Sun } from 'lucide-react'
import { useT } from '@/i18n'
import { SettingsSection, Segmented, type SegmentedOption } from './SettingsShared'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import {
  uiActions,
  type ContrastPreference,
  type PalettePreference,
  type TextScale,
  type ThemePreference,
} from '@/store/uiSlice'
import { cn } from '@/lib/utils'

/** 调色板中单个明暗色调的预览色。 */
export interface PaletteSwatch {
  bg: string
  fg: string
  accent: string
}

/** 调色板卡片定义：暖沙 / 经典蓝 / 海洋 / 余烬。 */
export interface PaletteOption {
  id: PalettePreference
  label: string
  light: PaletteSwatch
  dark: PaletteSwatch
}

/** 与 `index.css` 令牌保持一致的四套配色预览。 */
const PALETTE_OPTIONS: ReadonlyArray<PaletteOption> = [
  {
    id: 'sand',
    label: '暖沙 Sand',
    light: {
      bg: 'oklch(0.9746 0.009 78.28)',
      fg: 'oklch(0.2432 0.012 67.21)',
      accent: 'oklch(0.521 0.1386 42.89)',
    },
    dark: {
      bg: 'oklch(0.1962 0.0101 52.87)',
      fg: 'oklch(0.9543 0.0136 78.26)',
      accent: 'oklch(0.7273 0.1534 52.83)',
    },
  },
  {
    id: 'blue',
    label: '经典蓝 Blue',
    light: {
      bg: 'oklch(1 0 0)',
      fg: 'oklch(0.21 0.01 260)',
      accent: 'oklch(0.623 0.188 255)',
    },
    dark: {
      bg: 'oklch(0.145 0.004 260)',
      fg: 'oklch(0.975 0.003 260)',
      accent: 'oklch(0.68 0.165 255)',
    },
  },
  {
    id: 'ocean',
    label: '海洋 Ocean',
    light: {
      bg: 'oklch(0.985 0.006 225)',
      fg: 'oklch(0.225 0.018 245)',
      accent: 'oklch(0.59 0.155 232)',
    },
    dark: {
      bg: 'oklch(0.19 0.012 240)',
      fg: 'oklch(0.955 0.008 230)',
      accent: 'oklch(0.72 0.13 228)',
    },
  },
  {
    id: 'ember',
    label: '余烬 Ember',
    light: {
      bg: 'oklch(0.982 0.01 70)',
      fg: 'oklch(0.245 0.014 55)',
      accent: 'oklch(0.6 0.18 38)',
    },
    dark: {
      bg: 'oklch(0.195 0.012 42)',
      fg: 'oklch(0.955 0.012 75)',
      accent: 'oklch(0.74 0.16 50)',
    },
  },
]

/** 主题选项。 */
const THEME_OPTIONS: ReadonlyArray<SegmentedOption<ThemePreference>> = [
  { value: 'system', label: '跟随系统', icon: Monitor },
  { value: 'light', label: '浅色', icon: Sun },
  { value: 'dark', label: '深色', icon: Moon },
]

/** 字号选项。 */
const TEXT_SCALE_OPTIONS: ReadonlyArray<SegmentedOption<TextScale>> = [
  { value: 'default', label: '标准' },
  { value: 'large', label: '大字号' },
  { value: 'xlarge', label: '特大字号' },
]

/** 对比度选项。 */
const CONTRAST_OPTIONS: ReadonlyArray<SegmentedOption<ContrastPreference>> = [
  { value: 'standard', label: '标准' },
  { value: 'high', label: '高对比' },
]

/** 调色板卡片：左右并排展示亮色 / 暗色色样。 */
function PalettePicker({
  value,
  onChange,
}: {
  value: PalettePreference
  onChange: (value: PalettePreference) => void
}) {
  const { t, tText } = useT()
  return (
    <div className="grid grid-cols-2 gap-2">
      {PALETTE_OPTIONS.map((option) => {
        const active = value === option.id
        return (
          <button
            key={option.id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.id)}
            className={cn(
              'flex items-center gap-2.5 rounded-xl border p-2 text-left transition-colors',
              active
                ? 'border-primary/50 bg-primary/5'
                : 'border-border/80 hover:bg-accent/60',
            )}
          >
            <span className="flex h-10 w-16 shrink-0 overflow-hidden rounded-lg border border-border/70">
              {(['light', 'dark'] as const).map((tone) => {
                const swatch = option[tone]
                return (
                  <span
                    key={tone}
                    className="flex flex-1 flex-col items-center justify-center gap-1"
                    style={{ background: swatch.bg }}
                    aria-hidden
                  >
                    <span
                      className="text-[10px] leading-none font-semibold"
                      style={{ color: swatch.fg }}
                    >
                      Aa
                    </span>
                    <span
                      className="size-2 rounded-full"
                      style={{ background: swatch.accent }}
                    />
                  </span>
                )
              })}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[12px] font-medium">{tText(option.label)}</span>
              <span className="block text-[10px] text-muted-foreground">{t('亮 / 暗')}</span>
            </span>
            {active ? (
              <span className="flex size-4 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                <Check className="size-2.5" />
              </span>
            ) : (
              <span className="size-4 shrink-0 rounded-full border border-border" aria-hidden />
            )}
          </button>
        )
      })}
    </div>
  )
}

/** 外观分区。 */
export function AppearanceSettings() {
  const dispatch = useAppDispatch()
  const theme = useAppSelector((state) => state.ui.theme)
  const palette = useAppSelector((state) => state.ui.palette)
  const textScale = useAppSelector((state) => state.ui.textScale)
  const contrast = useAppSelector((state) => state.ui.contrast)
  const { t, tText } = useT()

  const translateOption = <T extends string>(
    option: SegmentedOption<T>,
  ): SegmentedOption<T> => ({ ...option, label: tText(option.label) })

  return (
    <div className="space-y-6">
      <SettingsSection
        title={t('主题')}
        hint={t('选择亮色、暗色，或跟随系统外观自动切换。')}
        scope="device"
      >
        <Segmented
          ariaLabel={t('主题')}
          value={theme}
          options={THEME_OPTIONS.map(translateOption)}
          onChange={(value) => dispatch(uiActions.themeChanged(value))}
        />
      </SettingsSection>

      <SettingsSection
        title={t('配色')}
        hint={t('每套配色都自带亮暗两套令牌，主题与配色可以独立选择。')}
        scope="device"
      >
        <PalettePicker
          value={palette}
          onChange={(value) => dispatch(uiActions.paletteChanged(value))}
        />
      </SettingsSection>

      <SettingsSection
        title={t('字号')}
        hint={t('缩放整个界面文字，列表、菜单与详情一起变化。')}
        scope="device"
      >
        <Segmented
          ariaLabel={t('字号')}
          value={textScale}
          options={TEXT_SCALE_OPTIONS.map(translateOption)}
          onChange={(value) => dispatch(uiActions.textScaleChanged(value))}
        />
      </SettingsSection>

      <SettingsSection
        title={t('对比度')}
        hint={t('高对比会强化文字、边框、悬停与焦点环，不改变强调色身份。')}
        scope="device"
      >
        <Segmented
          ariaLabel={t('对比度')}
          value={contrast}
          options={CONTRAST_OPTIONS.map(translateOption)}
          onChange={(value) => dispatch(uiActions.contrastChanged(value))}
        />
      </SettingsSection>
    </div>
  )
}
