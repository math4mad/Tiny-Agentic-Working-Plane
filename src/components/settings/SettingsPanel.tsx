/**
 * 设置面板：统一承载外观、工作区与 Agent 连接等配置项。
 *
 * 布局参照 Tiny-Todo 的设置弹层：左侧分组导航 + 右侧可滚动分区内容，
 * 支持顶部搜索、Esc / 点击遮罩关闭。
 */
import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useT } from '@/i18n'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { uiActions, type SettingsSectionId } from '@/store/uiSlice'
import { AgentSettings } from './AgentSettings'
import { AppearanceSettings } from './AppearanceSettings'
import { DocsSettings } from './DocsSettings'
import { LanguageSettings } from './LanguageSettings'
import { ResidentAgentSettings } from './ResidentAgentSettings'
import { SettingsNav } from './SettingsNav'
import { SETTINGS_SECTIONS } from './registry'
import { WorkspaceSettings } from './WorkspaceSettings'

/** 根据分区 id 渲染对应内容。 */
function SectionContent({ id }: { id: SettingsSectionId }) {
  switch (id) {
    case 'appearance':
      return <AppearanceSettings />
    case 'language':
      return null
    case 'workspace':
      return <WorkspaceSettings />
    case 'agent':
      return <AgentSettings />
    case 'resident':
      return <ResidentAgentSettings />
    case 'docs':
      return <DocsSettings />
  }
}

/** 全局设置面板：由 `ui.settingsOpen` 控制显隐。 */
export function SettingsPanel() {
  const dispatch = useAppDispatch()
  const open = useAppSelector((state) => state.ui.settingsOpen)
  const active = useAppSelector((state) => state.ui.settingsSection)
  const { t, tText } = useT()
  const section = SETTINGS_SECTIONS.find((item) => item.id === active) ?? SETTINGS_SECTIONS[0]

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return
      // 研究报告 / 正文弹层打开时，Esc 只关闭最上层弹层，不连带关闭设置面板。
      if (document.querySelectorAll('[role="dialog"][aria-modal="true"]').length > 1) return
      dispatch(uiActions.settingsClosed())
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [dispatch, open])

  if (!open) return null

  const close = (): void => {
    dispatch(uiActions.settingsClosed())
  }

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4"
      role="presentation"
      onClick={close}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('设置')}
        className="flex h-[min(78vh,660px)] w-[min(94vw,880px)] flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex shrink-0 items-start justify-between gap-3 px-5 py-4">
          <div className="min-w-0">
            <h2 className="text-[16px] font-semibold">{t('设置')}</h2>
            <p className="mt-0.5 text-[11.5px] text-muted-foreground">
              {t('偏好、工作区与 Agent 连接')}
            </p>
          </div>
          <Button variant="ghost" size="icon-sm" aria-label={t('关闭设置')} onClick={close}>
            <X className="size-4" />
          </Button>
        </div>

        <div className="flex min-h-0 flex-1 border-t border-border/70">
          <SettingsNav
            active={active}
            onSelect={(id) => dispatch(uiActions.settingsSectionChanged(id))}
          />
          <div className="min-w-0 flex-1 overflow-y-auto overscroll-contain px-6 py-5">
            {active === 'language' ? (
              <LanguageSettings />
            ) : (
              <>
                <div className="mb-5">
                  <h3 className="text-[14px] font-semibold">{tText(section.label)}</h3>
                  <p className="mt-0.5 text-[11.5px] text-muted-foreground">{tText(section.hint)}</p>
                </div>
                <SectionContent id={active} />
              </>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}
