/**
 * 评论弹层：评分 + 简短 / 详细评论。
 *
 * 详细评论用 Markdown 编辑器，提交后正文写入 Review 文件夹。
 */
import { useState } from 'react'
import { ActorFields } from '@/components/activity/ActorFields'
import { MarkdownEditor } from '@/components/MarkdownEditor'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/modal'
import { Textarea } from '@/components/ui/textarea'
import { useT } from '@/i18n'
import { DEFAULT_HUMAN, type Actor, type ReviewKind } from '@/domain/activity'
import { useAppDispatch } from '@/store/hooks'
import { activityActions } from '@/store/activitySlice'
import { cn } from '@/lib/utils'

/** 评论弹层属性。 */
export interface ReviewDialogProps {
  taskId: string
  onClose: () => void
}

/** 评分选择器：1–5 星。 */
function RatingPicker({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  const { t } = useT()
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((score) => (
        <button
          key={score}
          type="button"
          aria-label={t('{{score}} 分', { score })}
          onClick={() => onChange(score)}
          className={cn(
            'text-[15px] leading-none transition-colors',
            score <= value ? 'text-amber-500' : 'text-muted-foreground/35 hover:text-amber-500/70',
          )}
        >
          ★
        </button>
      ))}
      <span className="ml-1 text-[11px] text-muted-foreground">
        {t('{{score}} 分', { score: value })}
      </span>
    </div>
  )
}

/** 新增评论。 */
export function ReviewDialog({ taskId, onClose }: ReviewDialogProps) {
  const { t } = useT()
  const dispatch = useAppDispatch()
  const [actor, setActor] = useState<Actor>(DEFAULT_HUMAN)
  const [rating, setRating] = useState(4)
  const [kind, setKind] = useState<ReviewKind>('short')
  const [body, setBody] = useState('')
  const [error, setError] = useState<string | null>(null)

  const submit = (): void => {
    if (actor.name.trim().length === 0) {
      setError(t('请填写评论人'))
      return
    }
    if (body.trim().length === 0) {
      setError(t('请填写评论内容'))
      return
    }
    dispatch(
      activityActions.reviewCreateRequested({
        taskId,
        actor: { ...actor, name: actor.name.trim() },
        rating,
        kind,
        body,
      }),
    )
    onClose()
  }

  return (
    <Modal
      title={t('新增评论')}
      subtitle={t('简短评论内联保存；详细评论以 Markdown 文件保存')}
      widthClass="max-w-2xl"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onClose}>
            {t('取消')}
          </Button>
          <Button size="sm" onClick={submit}>
            {t('发表')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <ActorFields actor={actor} onChange={setActor} />

        <div className="flex items-center justify-between gap-3">
          <span className="text-[11px] text-muted-foreground">{t('评分')}</span>
          <RatingPicker value={rating} onChange={setRating} />
        </div>

        <div className="flex items-center gap-1">
          <Button
            type="button"
            size="xs"
            variant={kind === 'short' ? 'secondary' : 'ghost'}
            onClick={() => setKind('short')}
          >
            {t('简短评论')}
          </Button>
          <Button
            type="button"
            size="xs"
            variant={kind === 'detail' ? 'secondary' : 'ghost'}
            onClick={() => setKind('detail')}
          >
            {t('详细评论')}
          </Button>
        </div>

        {kind === 'short' ? (
          <Textarea
            value={body}
            onChange={(event) => {
              setBody(event.target.value)
              setError(null)
            }}
            placeholder={t('几句话说明结论、风险或待确认项…')}
            aria-label={t('评论内容')}
            className="min-h-20 resize-none text-[12.5px]"
          />
        ) : (
          <MarkdownEditor
            value={body}
            onChange={(value) => {
              setBody(value)
              setError(null)
            }}
            minHeightClass="min-h-36"
            ariaLabel={t('评论正文')}
          />
        )}

        {error !== null && <p className="text-[11px] text-destructive">{error}</p>}
      </div>
    </Modal>
  )
}
