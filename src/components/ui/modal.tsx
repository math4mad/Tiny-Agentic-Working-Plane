/**
 * 轻量弹层：标题栏 + 内容 + 页脚，供协作记录编辑使用。
 */
import { useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useT } from '@/i18n'
import { cn } from '@/lib/utils'

/** 弹层属性。 */
export interface ModalProps {
  title: string
  subtitle?: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  /** 副标题是否为 URI（等宽、单行截断）。 */
  subtitleMono?: boolean
  /** 面板宽度类，默认 `max-w-md`。 */
  widthClass?: string
}

/** 居中弹层；点击遮罩或按 Esc 关闭。 */
export function Modal({
  title,
  subtitle,
  subtitleMono,
  onClose,
  children,
  footer,
  widthClass,
}: ModalProps) {
  const { t } = useT()
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  // 挂到 body：任务详情在 Radix ScrollArea 内，避免 fixed 被滚动容器裁剪或截断可访问树。
  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/35 p-6 pt-[8vh]"
      role="presentation"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cn(
          'w-full rounded-xl border border-border bg-card shadow-xl',
          widthClass ?? 'max-w-md',
        )}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-border/70 px-4 py-3">
          <div className="min-w-0">
            <h2 className="text-[14px] font-semibold">{title}</h2>
            {subtitle !== undefined && (
              <p
                className={cn(
                  'mt-0.5 text-[11px] text-muted-foreground',
                  subtitleMono === true && 'truncate font-mono text-[10px]',
                )}
                title={subtitle}
              >
                {subtitle}
              </p>
            )}
          </div>
          <Button variant="ghost" size="icon-sm" aria-label={t('关闭')} onClick={onClose}>
            <X className="size-4" />
          </Button>
        </div>

        <div className="px-4 py-3">{children}</div>

        {footer !== undefined && (
          <div className="flex items-center justify-end gap-2 border-t border-border/70 px-4 py-2.5">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body,
  )
}
