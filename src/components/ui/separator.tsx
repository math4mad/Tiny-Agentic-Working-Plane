/**
 * shadcn/ui Separator：分隔线，仅使用 border 令牌，不手写 `<hr>`。
 */
import * as React from 'react'
import { cn } from '@/lib/utils'
import { Separator as SeparatorPrimitive } from 'radix-ui'

/** 分隔线属性：方向、是否纯装饰（decorative）由 Radix 提供。 */
function Separator({
  className,
  orientation = 'horizontal',
  decorative = true,
  ...props
}: React.ComponentProps<typeof SeparatorPrimitive.Root>) {
  return (
    <SeparatorPrimitive.Root
      data-slot="separator"
      decorative={decorative}
      orientation={orientation}
      className={cn(
        'shrink-0 bg-border data-[orientation=horizontal]:h-px data-[orientation=horizontal]:w-full data-[orientation=vertical]:h-full data-[orientation=vertical]:w-px',
        className,
      )}
      {...props}
    />
  )
}

export { Separator }
