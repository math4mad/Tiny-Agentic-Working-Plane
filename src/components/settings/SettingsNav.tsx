/**
 * 设置面板左侧导航：搜索过滤 + 分组分区列表。
 */
import { useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { useT } from '@/i18n'
import type { SettingsSectionId } from '@/store/uiSlice'
import { cn } from '@/lib/utils'
import {
  SETTINGS_GROUPS,
  SETTINGS_SECTIONS,
  filterSettingsSections,
  type SettingsSectionDef,
} from './registry'

/** 单个导航项。 */
function NavItem({
  section,
  selected,
  onSelect,
}: {
  section: SettingsSectionDef
  selected: boolean
  onSelect: () => void
}) {
  const Icon = section.icon
  const { tText } = useT()
  return (
    <button
      type="button"
      aria-current={selected ? 'page' : undefined}
      onClick={onSelect}
      className={cn(
        'flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[12.5px] transition-colors',
        selected
          ? 'bg-primary/10 font-medium text-primary'
          : 'text-muted-foreground hover:bg-accent/70 hover:text-foreground',
      )}
    >
      <Icon className="size-3.5 shrink-0" />
      <span className="min-w-0 flex-1 truncate">{tText(section.label)}</span>
    </button>
  )
}

/** 设置面板导航属性。 */
export interface SettingsNavProps {
  active: SettingsSectionId
  onSelect: (id: SettingsSectionId) => void
}

/** 左侧分组导航与搜索框。 */
export function SettingsNav({ active, onSelect }: SettingsNavProps) {
  const [query, setQuery] = useState('')
  const { t, tText } = useT()
  const trimmed = query.trim()
  const results = useMemo(() => filterSettingsSections(trimmed, tText), [trimmed, tText])

  return (
    <nav
      aria-label={t('设置导航')}
      className="flex w-48 shrink-0 flex-col border-r border-border/70 bg-muted/20"
    >
      <div className="shrink-0 border-b border-border/70 p-2.5">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground/70" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape' && query.length > 0) {
                event.preventDefault()
                event.stopPropagation()
                setQuery('')
              }
            }}
            placeholder={t('搜索设置')}
            aria-label={t('搜索设置')}
            spellCheck={false}
            className="h-8 w-full rounded-lg border border-border/70 bg-card pr-2 pl-8 text-[11.5px] text-foreground placeholder:text-muted-foreground/60 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none"
          />
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        {trimmed.length > 0 ? (
          results.length > 0 ? (
            <div className="flex flex-col gap-0.5">
              {results.map((section) => (
                <NavItem
                  key={section.id}
                  section={section}
                  selected={active === section.id}
                  onSelect={() => onSelect(section.id)}
                />
              ))}
            </div>
          ) : (
            <p className="px-2 py-3 text-[11.5px] leading-relaxed text-muted-foreground">
              {t('没有匹配「{{query}}」的设置项。', { query: trimmed })}
            </p>
          )
        ) : (
          <div className="flex flex-col gap-3">
            {SETTINGS_GROUPS.map((group) => {
              const sections = SETTINGS_SECTIONS.filter((section) => section.group === group.id)
              if (sections.length === 0) return null
              return (
                <div key={group.id} className="flex flex-col gap-0.5">
                  <p className="px-2.5 pb-0.5 text-[10px] font-semibold tracking-[0.1em] text-muted-foreground/70 uppercase">
                    {tText(group.label)}
                  </p>
                  {sections.map((section) => (
                    <NavItem
                      key={section.id}
                      section={section}
                      selected={active === section.id}
                      onSelect={() => onSelect(section.id)}
                    />
                  ))}
                </div>
              )
            })}
          </div>
        )}
      </div>
    </nav>
  )
}
