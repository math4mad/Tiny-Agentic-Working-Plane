/**
 * 外观菜单：切换主题与字号（写入 Redux，由 `useAppearance` 应用到文档）。
 */
import { ChevronUp, Monitor, Moon, Sun, Type } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { uiActions, type TextScale, type ThemePreference } from '@/store/uiSlice'

/** 主题选项（与 `ThemePreference` 一一对应）。 */
const THEME_OPTIONS: Array<{ value: ThemePreference; label: string; icon: typeof Sun }> = [
  { value: 'system', label: '跟随系统', icon: Monitor },
  { value: 'light', label: '浅色', icon: Sun },
  { value: 'dark', label: '深色', icon: Moon },
]

/** 左下角的外观菜单：主题（系统/浅色/深色）与字号档位。 */
export function ThemeMenu() {
  const dispatch = useAppDispatch()
  const theme = useAppSelector((state) => state.ui.theme)
  const textScale = useAppSelector((state) => state.ui.textScale)
  const ActiveIcon = THEME_OPTIONS.find((option) => option.value === theme)?.icon ?? Monitor

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" className="w-full justify-start gap-2 px-2.5">
          <ActiveIcon className="size-4 text-muted-foreground" />
          <span className="font-normal">外观</span>
          <ChevronUp className="ml-auto size-4 text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" side="top" className="w-52">
        <DropdownMenuLabel>主题</DropdownMenuLabel>
        <DropdownMenuRadioGroup
          value={theme}
          onValueChange={(value) => dispatch(uiActions.themeChanged(value as ThemePreference))}
        >
          {THEME_OPTIONS.map((option) => {
            const Icon = option.icon
            return (
              <DropdownMenuRadioItem key={option.value} value={option.value}>
                <Icon className="size-4 text-muted-foreground" data-icon="inline-start" />
                {option.label}
              </DropdownMenuRadioItem>
            )
          })}
        </DropdownMenuRadioGroup>

        <DropdownMenuSeparator />
        <DropdownMenuLabel>字号</DropdownMenuLabel>
        <DropdownMenuRadioGroup
          value={textScale}
          onValueChange={(value) => dispatch(uiActions.textScaleChanged(value as TextScale))}
        >
          <DropdownMenuRadioItem value="default">
            <Type className="size-4 text-muted-foreground" data-icon="inline-start" />
            标准字号
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="large">
            <Type className="size-4 text-muted-foreground" data-icon="inline-start" />
            大字号
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
