/**
 * 语言设置：在跟随系统 / English / 中文之间切换界面语言。
 */
import { useT, type TranslateFn } from '@/i18n'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { uiActions, type LanguageMode } from '@/store/uiSlice'
import { Segmented, SettingsSection, type SegmentedOption } from './SettingsShared'

/** 语言分段选项；English 与 中文 始终用各自语言显示。 */
function languageOptions(t: TranslateFn): ReadonlyArray<SegmentedOption<LanguageMode>> {
  return [
    { value: 'system', label: t('跟随系统') },
    { value: 'en', label: 'English' },
    { value: 'zh', label: '中文' },
  ]
}

/** 语言设置分区。 */
export function LanguageSettings() {
  const dispatch = useAppDispatch()
  const language = useAppSelector((state) => state.ui.language)
  const { t } = useT()

  return (
    <div className="space-y-6">
      <SettingsSection
        title={t('语言')}
        hint={t('只翻译应用界面，你写的内容保持原文。')}
        scope="device"
      >
        <Segmented
          ariaLabel={t('语言')}
          value={language}
          options={languageOptions(t)}
          onChange={(value) => dispatch(uiActions.languageChanged(value))}
        />
      </SettingsSection>
    </div>
  )
}
