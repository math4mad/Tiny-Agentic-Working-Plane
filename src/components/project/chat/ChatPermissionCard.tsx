/**
 * Chat 页面里的工具确认卡片：复用常驻 Agent 的 permission 状态与允许 / 拒绝动作。
 */
import { ShieldAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useT } from '@/i18n'

/** 工具确认卡片属性。 */
export interface ChatPermissionCardProps {
  /** 等待用户回答的确认门请求。 */
  permission: {
    requestId: string
    title: string
    message: string
  }
  /** 用户允许或拒绝当前请求。 */
  onRespond: (requestId: string, allow: boolean) => void
}

/** 展示一次工具调用确认：标题、参数摘要与允许 / 拒绝按钮。 */
export function ChatPermissionCard({ permission, onRespond }: ChatPermissionCardProps) {
  const { t } = useT()
  return (
    <div className="mx-4 mb-2 shrink-0 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-2.5">
      <div className="flex items-center gap-1.5 text-[12px] font-medium">
        <ShieldAlert className="size-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
        <span className="min-w-0 truncate">{permission.title}</span>
      </div>
      {permission.message.length > 0 && (
        <pre className="mt-1 max-h-24 overflow-auto rounded-md bg-background/60 px-2 py-1 font-mono text-[10.5px] leading-4 break-all whitespace-pre-wrap text-foreground/80">
          {permission.message}
        </pre>
      )}
      <div className="mt-2 flex items-center justify-end gap-1.5">
        <Button
          variant="outline"
          size="xs"
          onClick={() => onRespond(permission.requestId, false)}
        >
          {t('拒绝')}
        </Button>
        <Button size="xs" onClick={() => onRespond(permission.requestId, true)}>
          {t('允许')}
        </Button>
      </div>
    </div>
  )
}
