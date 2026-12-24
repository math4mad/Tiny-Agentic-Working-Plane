/**
 * 正文查看弹层：按 URI 拉取备忘录 / 详细评论的 Markdown 正文。
 */
import { useEffect, useRef, useState } from 'react'
import { Check, Link2 } from 'lucide-react'
import { MarkdownView } from '@/components/MarkdownView'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/modal'
import { useT } from '@/i18n'
import { copyToClipboard } from '@/lib/taskLink'

/** 正文弹层属性。 */
export interface BodyDialogProps {
  title: string
  uri: string
  load: () => Promise<string>
  onClose: () => void
}

/** 读取并渲染 Markdown 正文。 */
export function BodyDialog({ title, uri, load, onClose }: BodyDialogProps) {
  const { t } = useT()
  const [body, setBody] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [mode, setMode] = useState<'render' | 'source'>('render')
  // 正文加载函数每次渲染都会新建，用 ref 固定最新实现，避免 effect 反复触发。
  const loadRef = useRef(load)
  loadRef.current = load

  useEffect(() => {
    let alive = true
    setBody(null)
    setError(null)
    void loadRef
      .current()
      .then((text) => {
        if (alive) setBody(text)
      })
      .catch((cause: unknown) => {
        if (alive) setError(cause instanceof Error ? cause.message : t('读取正文失败'))
      })
    return () => {
      alive = false
    }
  }, [uri])

  return (
    <Modal
      title={title}
      subtitle={uri}
      subtitleMono
      widthClass="max-w-3xl"
      onClose={onClose}
      footer={
        <>
          <Button
            variant="ghost"
            size="sm"
            className="gap-1.5"
            onClick={() => {
              void copyToClipboard(uri).then((ok) => {
                if (!ok) return
                setCopied(true)
                window.setTimeout(() => setCopied(false), 1500)
              })
            }}
          >
            {copied ? <Check className="size-3.5" /> : <Link2 className="size-3.5" />}
            {copied ? t('已复制 URI') : t('复制 URI')}
          </Button>
          <Button size="sm" onClick={onClose}>
            {t('关闭')}
          </Button>
        </>
      }
    >
      {error !== null ? (
        <p className="text-[12px] text-destructive">{error}</p>
      ) : body === null ? (
        <p className="text-[12px] text-muted-foreground">{t('正在读取正文…')}</p>
      ) : (
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-end gap-1">
            <button
              type="button"
              onClick={() => setMode('render')}
              className={
                mode === 'render'
                  ? 'rounded bg-secondary px-2 py-0.5 text-[10.5px] font-medium text-secondary-foreground'
                  : 'rounded px-2 py-0.5 text-[10.5px] text-muted-foreground hover:text-foreground'
              }
            >
              {t('渲染')}
            </button>
            <button
              type="button"
              onClick={() => setMode('source')}
              className={
                mode === 'source'
                  ? 'rounded bg-secondary px-2 py-0.5 text-[10.5px] font-medium text-secondary-foreground'
                  : 'rounded px-2 py-0.5 text-[10.5px] text-muted-foreground hover:text-foreground'
              }
            >
              {t('原文')}
            </button>
          </div>

          <div className="max-h-[62vh] overflow-y-auto pr-1">
            {mode === 'render' ? (
              <MarkdownView markdown={body} />
            ) : (
              <pre className="font-mono text-[11px] leading-5 whitespace-pre-wrap wrap-break-word text-foreground/85">
                {body}
              </pre>
            )}
          </div>
        </div>
      )}
    </Modal>
  )
}
