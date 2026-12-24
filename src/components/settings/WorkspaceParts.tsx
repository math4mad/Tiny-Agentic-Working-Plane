/**
 * 工作区设置里复用的小组件：复制 URI 按钮与新建研究报告弹层。
 */
import { useState } from 'react'
import { Check, Link2 } from 'lucide-react'
import { MarkdownEditor } from '@/components/MarkdownEditor'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Modal } from '@/components/ui/modal'
import { createResearchReport } from '@/api/workspace'
import { useT } from '@/i18n'
import { copyToClipboard } from '@/lib/taskLink'

/** 复制 URI 的小按钮。 */
export function CopyUri({ uri }: { uri: string }) {
  const [copied, setCopied] = useState(false)
  const { t } = useT()
  return (
    <button
      type="button"
      aria-label={t('复制 URI')}
      title={uri}
      onClick={() => {
        void copyToClipboard(uri).then((ok) => {
          if (!ok) return
          setCopied(true)
          window.setTimeout(() => setCopied(false), 1200)
        })
      }}
      className="flex size-4.5 shrink-0 items-center justify-center rounded text-muted-foreground/50 transition-colors hover:bg-accent hover:text-foreground"
    >
      {copied ? <Check className="size-2.5 text-emerald-600" /> : <Link2 className="size-2.5" />}
    </button>
  )
}

/** 新建研究报告弹层属性。 */
export interface ResearchDialogProps {
  onClose: () => void
  onCreated: () => void
}

/** 新建研究报告弹层。 */
export function ResearchDialog({ onClose, onCreated }: ResearchDialogProps) {
  const { t } = useT()
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const save = (): void => {
    if (title.trim().length === 0 || body.trim().length === 0) {
      setError(t('请填写标题与正文'))
      return
    }
    setSaving(true)
    void createResearchReport({ title, body })
      .then(() => {
        onCreated()
        onClose()
      })
      .catch((cause: unknown) => {
        setError(cause instanceof Error ? cause.message : t('保存失败'))
      })
      .finally(() => setSaving(false))
  }

  return (
    <Modal
      title={t('新建研究报告')}
      subtitle={t('保存到 .agentworkingplane/Research/')}
      widthClass="max-w-lg"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onClose}>
            {t('取消')}
          </Button>
          <Button size="sm" onClick={save} disabled={saving}>
            {t('保存')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <Input
          autoFocus
          value={title}
          onChange={(event) => {
            setTitle(event.target.value)
            setError(null)
          }}
          placeholder={t('报告标题，例如：Jira 调研')}
          className="text-[13px]"
        />
        <MarkdownEditor
          value={body}
          onChange={(value) => {
            setBody(value)
            setError(null)
          }}
          minHeightClass="min-h-36"
          ariaLabel={t('研究报告正文')}
        />
        {error !== null && <p className="text-[11px] text-destructive">{error}</p>}
      </div>
    </Modal>
  )
}
