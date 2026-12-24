/**
 * 设置面板的共享小组件：分区标题、作用域徽标与分段选择器。
 */
import type { ReactNode } from 'react'
import { Check } from 'lucide-react'
import { useT } from '@/i18n'
import { cn } from '@/lib/utils'

/** 设置项作用域：设备本地、当前工作区或桌面端主机。 */
export type SettingsScope = 'device' | 'workspace' | 'host'

/** 作用域徽标文案。 */
const SCOPE_LABEL: Record<SettingsScope, string> = {
  device: '此设备',
  workspace: '工作区',
  host: '桌面端',
}

/** 单个设置分区外壳：标题 + 作用域徽标 + 说明 + 内容。 */
export function SettingsSection({
  title,
  hint,
  scope,
  action,
  children,
}: {
  title: string
  hint?: string
  scope: SettingsScope
  action?: ReactNode
  children: ReactNode
}) {
  const { tText } = useT()
  return (
    <section className="space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <h3 className="text-[11px] font-semibold tracking-[0.08em] text-muted-foreground uppercase">
              {title}
            </h3>
            <span className="rounded-full border border-border/80 px-1.5 py-px text-[9.5px] text-muted-foreground/80">
              {tText(SCOPE_LABEL[scope])}
            </span>
          </div>
          {hint !== undefined && (
            <p className="mt-1 text-[11.5px] leading-relaxed text-muted-foreground">{hint}</p>
          )}
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}

/** 分段选择器的单个选项。 */
export interface SegmentedOption<T extends string> {
  value: T
  label: string
  icon?: typeof Check
}

/** 分段选择器：用于主题、字号与对比度等互斥选项。 */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
}: {
  value: T
  options: ReadonlyArray<SegmentedOption<T>>
  onChange: (value: T) => void
  ariaLabel: string
}) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className="flex rounded-xl bg-muted/70 p-1 dark:bg-black/20"
    >
      {options.map((option) => {
        const active = value === option.value
        const Icon = option.icon
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={cn(
              'flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg px-2.5 text-[12px] font-medium transition-colors',
              active
                ? 'bg-card text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {Icon !== undefined && <Icon className="size-3.5" />}
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
