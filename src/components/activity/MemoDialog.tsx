/**
 * 新建 / 编辑备忘录：标题 + Markdown 正文，正文由后端写入 Memo 文件夹。
 */
import { useEffect, useState } from 'react'
import { MarkdownEditor } from '@/components/MarkdownEditor'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Modal } from '@/components/ui/modal'
import { fetchMemoBody } from '@/api/activity'
import { useT } from '@/i18n'
import { DEFAULT_HUMAN, type Memo } from '@/domain/activity'
import { useAppDispatch } from '@/store/hooks'
import { activityActions } from '@/store/activitySlice'

/** 备忘录弹层属性；传 `memo` 表示编辑。 */
export interface MemoDialogProps {
  taskId: string
  memo?: Memo
  onClose: () => void
}

/** 新建或编辑备忘录。 */
export function MemoDialog({ taskId, memo, onClose }: MemoDialogProps) {
  const { t } = useT()
  const dispatch = useAppDispatch()
  const [title, setTitle] = useState(memo?.title ?? '')
  const [body, setBody] = useState('')
  const [loading, setLoading] = useState(memo !== undefined)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (memo === undefined) return
    let alive = true
    setLoading(true)
    void fetchMemoBody(memo.id)
      .then((text) => {
        if (alive) setBody(text)
      })
      .catch((cause: unknown) => {
        if (alive) setError(cause instanceof Error ? cause.message : t('读取备忘录失败'))
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [memo])

  const submit = (): void => {
    const nextTitle = title.trim()
    const nextBody = body.trim()
    if (nextTitle.length === 0) {
      setError(t('请填写备忘录标题'))
      return
    }
    if (nextBody.length === 0) {
      setError(t('请填写备忘录内容'))
      return
    }

    if (memo === undefined) {
      dispatch(
        activityActions.memoCreateRequested({
          taskId,
          title: nextTitle,
          body: nextBody,
          actor: DEFAULT_HUMAN,
        }),
      )
    } else {
      dispatch(
        activityActions.memoUpdateRequested({
          id: memo.id,
          taskId,
          title: nextTitle,
          body: nextBody,
        }),
      )
    }
    onClose()
  }

  return (
    <Modal
      title={memo === undefined ? t('添加备忘录') : t('编辑备忘录')}
      subtitle={t('正文以 Markdown 文件保存，列表只显示标题与一句话摘要')}
      widthClass="max-w-2xl"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onClose}>
            {t('取消')}
          </Button>
          <Button size="sm" onClick={submit} disabled={loading}>
            {memo === undefined ? t('添加') : t('保存')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <label className="flex flex-col gap-1 text-[11px] text-muted-foreground">
          {t('标题')}
          <Input
            autoFocus
            value={title}
            onChange={(event) => {
              setTitle(event.target.value)
              setError(null)
            }}
            placeholder={t('例如：URI 域名规则调研')}
            className="text-[13px]"
          />
        </label>

        <MarkdownEditor
          value={body}
          onChange={(value) => {
            setBody(value)
            setError(null)
          }}
          ariaLabel={t('备忘录正文')}
        />

        {loading && (
          <p className="text-[11px] text-muted-foreground">{t('正在读取正文…')}</p>
        )}
        {error !== null && <p className="text-[11px] text-destructive">{error}</p>}
      </div>
    </Modal>
  )
}
