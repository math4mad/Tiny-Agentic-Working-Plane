/**
 * Project 页签栏：可拖动调整顺序、按项目增减页签，并通过「+」视图选择器
 * 参照 Jira 的「视图 → 添加到导航」交互手动添加隐藏页签。
 */
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { motion } from 'motion/react'
import { ChevronDown, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import type { ProjectTabId } from '@/domain/projectTabs'
import { useT } from '@/i18n'
import { cn } from '@/lib/utils'
import { PROJECT_TAB_DEFS, PROJECT_TAB_META } from './projectTabMeta'

/** 页签下划线的弹簧参数（参照 Tiny-Todo）。 */
const TAB_SPRING = { type: 'spring', stiffness: 520, damping: 38 } as const

/** 页签栏属性。 */
export interface ProjectTabBarProps {
  tabs: ProjectTabId[]
  active: ProjectTabId
  onSelect: (id: ProjectTabId) => void
  onAdd: (id: ProjectTabId) => void
  onRemove: (id: ProjectTabId) => void
  onMove: (id: ProjectTabId, offset: -1 | 1) => void
  onReorder: (fromId: ProjectTabId, toId: ProjectTabId) => void
}

/** Jira 风格的「添加视图」选择器与可拖动项目页签栏。 */
export function ProjectTabBar({
  tabs,
  active,
  onSelect,
  onAdd,
  onRemove,
  onMove,
  onReorder,
}: ProjectTabBarProps) {
  const { t, tText } = useT()
  const [draggedId, setDraggedId] = useState<ProjectTabId | null>(null)
  const [dropTarget, setDropTarget] = useState<ProjectTabId | null>(null)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [candidate, setCandidate] = useState<ProjectTabId | null>(null)
  const addAreaRef = useRef<HTMLDivElement | null>(null)
  const tabRefs = useRef(new Map<ProjectTabId, HTMLDivElement>())
  const dragRef = useRef<{
    id: ProjectTabId
    startX: number
    moved: boolean
    pointerId: number
  } | null>(null)
  const suppressClickRef = useRef<ProjectTabId | null>(null)

  const available = useMemo(
    () => PROJECT_TAB_DEFS.filter((def) => !tabs.includes(def.id)),
    [tabs],
  )
  const selected = candidate !== null ? PROJECT_TAB_META[candidate] : null

  useEffect(() => {
    if (!pickerOpen) return
    setCandidate((current) => {
      if (current !== null && !tabs.includes(current)) return current
      return available[0]?.id ?? null
    })
  }, [available, pickerOpen, tabs])

  useEffect(() => {
    if (!pickerOpen) return
    const onPointerDown = (event: PointerEvent): void => {
      const target = event.target as Node | null
      if (target !== null && addAreaRef.current?.contains(target) === true) return
      setPickerOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') setPickerOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [pickerOpen])

  /** 按横向坐标找到最近的页签，作为拖拽落点。 */
  const targetAt = (clientX: number): ProjectTabId | null => {
    let nearest: ProjectTabId | null = null
    let best = Number.POSITIVE_INFINITY
    for (const tabId of tabs) {
      const element = tabRefs.current.get(tabId)
      if (element === undefined) continue
      const rect = element.getBoundingClientRect()
      const distance = Math.abs(clientX - (rect.left + rect.width / 2))
      if (distance < best) {
        best = distance
        nearest = tabId
      }
    }
    return nearest
  }

  const startPointerDrag = (
    id: ProjectTabId,
    event: ReactPointerEvent<HTMLButtonElement>,
  ): void => {
    if (event.button !== 0) return
    dragRef.current = {
      id,
      startX: event.clientX,
      moved: false,
      pointerId: event.pointerId,
    }
    try {
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch {
      // 某些环境不支持 pointer capture 时仍由元素自身事件继续。
    }
  }

  const movePointerDrag = (
    id: ProjectTabId,
    event: ReactPointerEvent<HTMLButtonElement>,
  ): void => {
    const drag = dragRef.current
    if (drag === null || drag.id !== id) return
    if (!drag.moved) {
      if (Math.abs(event.clientX - drag.startX) < 5) return
      drag.moved = true
      setDraggedId(id)
    }
    event.preventDefault()
    const target = targetAt(event.clientX)
    setDropTarget(target !== null && target !== id ? target : null)
  }

  const endPointerDrag = (
    id: ProjectTabId,
    event: ReactPointerEvent<HTMLButtonElement>,
    cancelled: boolean,
  ): void => {
    const drag = dragRef.current
    if (drag === null || drag.id !== id) return
    dragRef.current = null
    try {
      event.currentTarget.releasePointerCapture(event.pointerId)
    } catch {
      // 指针未捕获时忽略释放失败。
    }
    if (drag.moved) {
      suppressClickRef.current = id
      const target = cancelled ? null : targetAt(event.clientX)
      if (target !== null && target !== id) onReorder(id, target)
    }
    setDraggedId(null)
    setDropTarget(null)
  }

  const addSelected = (): void => {
    if (selected === null) return
    onAdd(selected.id)
    setPickerOpen(false)
    setCandidate(null)
  }

  return (
    <div className="relative flex items-center gap-0.5 border-b border-border/70 px-5 pb-0">
      <div
        role="tablist"
        aria-label={t('项目视图页签')}
        className="flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto overflow-y-hidden"
      >
        {tabs.map((id, index) => {
          const def = PROJECT_TAB_META[id]
          const Icon = def.icon
          const isActive = id === active
          return (
            <div
              key={id}
              role="presentation"
              ref={(element) => {
                if (element === null) tabRefs.current.delete(id)
                else tabRefs.current.set(id, element)
              }}
              className={cn(
                'group relative flex shrink-0 items-center rounded-md transition-colors',
                dropTarget === id && draggedId !== null && draggedId !== id && 'bg-primary/10 ring-1 ring-primary/30',
                draggedId === id && 'opacity-45',
              )}
            >
              <button
                type="button"
                role="tab"
                aria-selected={isActive}
                onPointerDown={(event) => startPointerDrag(id, event)}
                onPointerMove={(event) => movePointerDrag(id, event)}
                onPointerUp={(event) => endPointerDrag(id, event, false)}
                onPointerCancel={(event) => endPointerDrag(id, event, true)}
                onClick={() => {
                  if (suppressClickRef.current === id) {
                    suppressClickRef.current = null
                    return
                  }
                  onSelect(id)
                }}
                className={cn(
                  'relative inline-flex h-8 touch-none cursor-grab items-center gap-1.5 px-2.5 text-[12px] transition-colors select-none active:cursor-grabbing',
                  isActive
                    ? 'font-medium text-foreground'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <Icon
                  className={cn('size-3.5 shrink-0', isActive ? 'text-primary' : 'opacity-70')}
                  strokeWidth={2.1}
                />
                {tText(def.label)}
                {isActive && (
                  <motion.span
                    layoutId="project-tab-underline"
                    className="absolute inset-x-2.5 bottom-0 h-[2px] rounded-full bg-primary"
                    transition={TAB_SPRING}
                  />
                )}
              </button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    aria-label={t('页签操作 {{label}}', { label: tText(def.label) })}
                    className="mr-0.5 flex size-4.5 items-center justify-center rounded text-muted-foreground/55 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 hover:bg-accent hover:text-foreground focus-visible:opacity-100"
                  >
                    <ChevronDown className="size-3" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-40">
                  <DropdownMenuItem disabled={index === 0} onSelect={() => onMove(id, -1)}>
                    {t('左移页签')}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    disabled={index === tabs.length - 1}
                    onSelect={() => onMove(id, 1)}
                  >
                    {t('右移页签')}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    disabled={tabs.length <= 1}
                    variant="destructive"
                    onSelect={() => onRemove(id)}
                  >
                    {t('移除页签')}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          )
        })}
      </div>

      <div ref={addAreaRef} className="relative shrink-0 pl-1">
        <button
          type="button"
          aria-label={t('添加视图')}
          title={t('添加视图')}
          aria-expanded={pickerOpen}
          aria-haspopup="dialog"
          onClick={() => setPickerOpen((open) => !open)}
          className={cn(
            'flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground',
            pickerOpen && 'bg-accent text-foreground',
          )}
        >
          <Plus className="size-4" />
        </button>

        {pickerOpen && (
          <div
            role="dialog"
            aria-label={t('添加视图')}
            className="absolute top-full right-0 z-40 mt-1 flex w-[min(32rem,calc(100vw-3rem))] overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-xl"
          >
            <div className="w-44 shrink-0 border-r border-border/70 bg-muted/20 p-2">
              <p className="px-2 pt-1 pb-1.5 text-[10px] font-semibold tracking-[0.1em] text-muted-foreground/75 uppercase">
                {t('视图')}
              </p>
              {available.length === 0 ? (
                <p className="px-2 py-2 text-[11px] leading-5 text-muted-foreground">
                  {t('所有视图都已添加')}
                </p>
              ) : (
                <div role="listbox" aria-label={t('视图')} className="flex flex-col gap-0.5">
                  {available.map((def) => {
                    const Icon = def.icon
                    const isSelected = selected?.id === def.id
                    return (
                      <button
                        key={def.id}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => setCandidate(def.id)}
                        className={cn(
                          'flex h-8 w-full items-center gap-2 rounded-lg px-2 text-left text-[12px] transition-colors',
                          isSelected
                            ? 'bg-card font-medium text-foreground shadow-xs'
                            : 'text-muted-foreground hover:bg-accent/70 hover:text-foreground',
                        )}
                      >
                        <Icon className="size-3.5 shrink-0 opacity-75" strokeWidth={2.1} />
                        <span className="min-w-0 flex-1 truncate">{tText(def.label)}</span>
                      </button>
                    )
                  })}
                </div>
              )}
            </div>

            <div className="flex min-w-0 flex-1 flex-col p-4">
              {selected !== null ? (
                <>
                  <div className="flex items-center gap-2">
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <selected.icon className="size-4" strokeWidth={2.1} />
                    </span>
                    <p className="min-w-0 truncate text-[13px] font-semibold">
                      {tText(selected.label)}
                    </p>
                  </div>
                  <p className="mt-2 min-h-10 text-[11.5px] leading-5 text-muted-foreground">
                    {tText(selected.hint)}
                  </p>
                  <Button size="sm" className="mt-auto self-start" onClick={addSelected}>
                    {t('添加到导航')}
                  </Button>
                </>
              ) : (
                <p className="my-auto text-center text-[12px] text-muted-foreground">
                  {t('所有视图都已添加')}
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
