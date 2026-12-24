/**
 * 任务详情里的协作区：备忘录、提交信息、评论与时间轴。
 *
 * 四条链路都以 URI 呈现：每条记录悬停可复制自己的 `workingplane://…` 地址，
 * 长正文（备忘录 / 详细评论）通过 URI 按需加载。
 */
import { useEffect, useState } from 'react'
import { ArrowUpRight, History, MessageCircle, Pencil, Trash2 } from 'lucide-react'
import { BodyDialog } from '@/components/activity/BodyDialog'
import { MemoDialog } from '@/components/activity/MemoDialog'
import { ReviewDialog } from '@/components/activity/ReviewDialog'
import { SubmissionDialog } from '@/components/activity/SubmissionDialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/modal'
import { fetchMemoBody, fetchReviewBody } from '@/api/activity'
import {
  activityUri,
  actorEmoji,
  actorLabel,
  timelineFor,
  type ActivityKind,
  type Memo,
  type Review,
} from '@/domain/activity'
import type { Task } from '@/domain/task'
import { useT } from '@/i18n'
import { cn } from '@/lib/utils'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { activityActions } from '@/store/activitySlice'
import {
  AddButton,
  CopyUriButton,
  SectionHeader,
  Stars,
  SubmissionRow,
  TIMELINE_DOT,
  stamp,
} from './TaskActivityParts'
import {
  selectActivity,
  selectActivityError,
  selectActivityStatus,
} from '@/store/activitySelectors'

/** 协作区属性。 */
export interface TaskActivityPanelProps {
  task: Task
  workspaceId: string
}

/** 协作记录区：四个小节 + 三个编辑弹层。 */
export function TaskActivityPanel({ task, workspaceId }: TaskActivityPanelProps) {
  const { lang, t } = useT()
  const dispatch = useAppDispatch()
  const activity = useAppSelector(selectActivity(task.id))
  const status = useAppSelector(selectActivityStatus(task.id))
  const error = useAppSelector(selectActivityError(task.id))

  const [dialog, setDialog] = useState<
    | { kind: 'memo'; memo?: Memo }
    | { kind: 'submission' }
    | { kind: 'review' }
    | { kind: 'read-memo'; memo: Memo }
    | { kind: 'read-review'; review: Review }
    | null
  >(null)

  const [confirm, setConfirm] = useState<
    { kind: ActivityKind; id: string; label: string } | null
  >(null)

  useEffect(() => {
    dispatch(activityActions.loadRequested(task.id))
  }, [dispatch, task.id])

  const timeline = timelineFor(task, activity, workspaceId, lang)
  const empty =
    activity.memos.length === 0 &&
    activity.submissions.length === 0 &&
    activity.reviews.length === 0

  return (
    <div className="mt-4 flex flex-col gap-4">
      {/* 备忘录 */}
      <section>
        <SectionHeader
          icon={Pencil}
          title={t('Memo 备忘录')}
          action={
            <AddButton label={t('添加备忘录')} onClick={() => setDialog({ kind: 'memo' })} />
          }
        />
        {activity.memos.length === 0 ? (
          <p className="px-1.5 py-1 text-[11px] text-muted-foreground/60">
            {t('还没有备忘录，添加上下文资料或调研结论。')}
          </p>
        ) : (
          <div className="flex flex-col">
            {activity.memos.map((memo) => (
              <div
                key={memo.id}
                className="group flex items-center gap-1.5 rounded-md px-1.5 py-1 transition-colors hover:bg-accent/45"
              >
                <span className="size-1.5 shrink-0 rounded-full border border-primary/50" />
                <button
                  type="button"
                  className="min-w-0 flex-1 text-left"
                  onClick={() => setDialog({ kind: 'read-memo', memo })}
                >
                  <p className="truncate text-[12.5px] leading-5">{memo.title}</p>
                  {memo.summary.length > 0 && (
                    <p className="truncate text-[10.5px] leading-4 text-muted-foreground">
                      {memo.summary}
                    </p>
                  )}
                </button>
                <span className="shrink-0 text-[9.5px] text-muted-foreground/60">
                  {stamp(memo.updatedAt)}
                </span>
                <CopyUriButton uri={activityUri(workspaceId, task.id, 'memo', memo.id)} />
                <button
                  type="button"
                  aria-label={t('编辑备忘录 {{title}}', { title: memo.title })}
                  onClick={() => setDialog({ kind: 'memo', memo })}
                  className="flex size-4.5 shrink-0 items-center justify-center rounded text-muted-foreground/60 hover:bg-accent hover:text-foreground"
                >
                  <Pencil className="size-2.5" />
                </button>
                <button
                  type="button"
                  aria-label={t('删除备忘录 {{title}}', { title: memo.title })}
                  onClick={() => setConfirm({ kind: 'memo', id: memo.id, label: memo.title })}
                  className="flex size-4.5 shrink-0 items-center justify-center rounded text-muted-foreground/40 transition-colors hover:bg-destructive/10 hover:text-destructive"
                >
                  <Trash2 className="size-2.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 提交信息 */}
      <section>
        <SectionHeader
          icon={ArrowUpRight}
          title={t('提交信息')}
          action={
            <AddButton label={t('记录提交')} onClick={() => setDialog({ kind: 'submission' })} />
          }
        />
        {activity.submissions.length === 0 ? (
          <p className="px-1.5 py-1 text-[11px] text-muted-foreground/60">
            {t('还没有提交记录；完成后回填 hash、提交人与机器。')}
          </p>
        ) : (
          <div className="flex flex-col">
            {activity.submissions.map((submission) => (
              <SubmissionRow
                key={submission.id}
                submission={submission}
                uri={activityUri(workspaceId, task.id, 'submission', submission.id)}
                onDelete={() =>
                  setConfirm({
                    kind: 'submission',
                    id: submission.id,
                    label: t('提交 {{value}}', {
                      value: submission.hash || actorLabel(submission.actor),
                    }),
                  })
                }
              />
            ))}
          </div>
        )}
      </section>

      {/* 评论 */}
      <section>
        <SectionHeader
          icon={MessageCircle}
          title={t('评论')}
          action={<AddButton label={t('新增评论')} onClick={() => setDialog({ kind: 'review' })} />}
        />
        {activity.reviews.length === 0 ? (
          <p className="px-1.5 py-1 text-[11px] text-muted-foreground/60">
            {t('还没有评论；可自评或邀请人类 / Agent 评审。')}
          </p>
        ) : (
          <div className="flex flex-col gap-1.5">
            {activity.reviews.map((review) => (
              <div
                key={review.id}
                className="group rounded-lg border border-border/70 px-2 py-1.5"
              >
                <div className="flex min-w-0 items-center gap-1.5">
                  <span className="grid size-4.5 shrink-0 place-items-center rounded-full bg-muted text-[9px]">
                    {actorEmoji(review.actor)}
                  </span>
                  <span className="truncate text-[11.5px] font-medium">{review.actor.name}</span>
                  <Stars rating={review.rating} />
                  <Badge
                    variant="outline"
                    className="h-4 shrink-0 rounded border-border/70 px-1 text-[9.5px] font-normal text-muted-foreground"
                  >
                    {review.kind === 'short' ? t('简短') : t('详细')}
                  </Badge>
                  <span className="ml-auto shrink-0 text-[10px] text-muted-foreground/80">
                    {stamp(review.createdAt)}
                  </span>
                  <CopyUriButton uri={activityUri(workspaceId, task.id, 'review', review.id)} />
                  <button
                    type="button"
                    aria-label={t('删除评论')}
                    onClick={() =>
                      setConfirm({
                        kind: 'review',
                        id: review.id,
                        label: t('{{name}} 的 {{score}} 分评论', {
                          name: review.actor.name,
                          score: review.rating,
                        }),
                      })
                    }
                    className="flex size-4.5 shrink-0 items-center justify-center rounded text-muted-foreground/40 transition-colors hover:bg-destructive/10 hover:text-destructive"
                  >
                    <Trash2 className="size-2.5" />
                  </button>
                </div>

                <p className="mt-1 line-clamp-2 text-[12px] leading-5 text-foreground/90">
                  {review.summary}
                </p>

                {review.kind === 'detail' && (
                  <Button
                    variant="link"
                    size="xs"
                    className="mt-0.5 h-5 px-0 text-[10.5px] text-primary"
                    onClick={() => setDialog({ kind: 'read-review', review })}
                  >
                    {t('查看全文')}
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 时间轴 */}
      <section>
        <SectionHeader icon={History} title={t('时间轴')} />
        {empty && task.completedAt === null ? (
          <p className="px-1.5 py-1 text-[11px] text-muted-foreground/60">
            {t('出现备忘录、提交或评论后，这里会按时间串联整条链路。')}
          </p>
        ) : (
          <ol className="ml-1 border-l border-border/70 pl-3">
            {timeline.map((event) => (
              <li key={event.id} className="group relative pb-2 last:pb-0">
                <span
                  className={cn(
                    'absolute top-1.5 -left-3.75 size-1.5 rounded-full',
                    TIMELINE_DOT[event.kind],
                  )}
                />
                <div className="flex min-w-0 items-baseline gap-2">
                  <span className="truncate text-[11.5px]">{event.title}</span>
                  <span className="ml-auto shrink-0 text-[10px] text-muted-foreground/80">
                    {stamp(event.at)}
                  </span>
                  {event.uri !== null && <CopyUriButton uri={event.uri} />}
                </div>
                {event.detail.length > 0 && (
                  <p className="truncate text-[10.5px] text-muted-foreground/80">{event.detail}</p>
                )}
              </li>
            ))}
          </ol>
        )}
      </section>

      {status === 'loading' && empty && (
        <p className="px-1 text-[10.5px] text-muted-foreground">{t('正在加载协作记录…')}</p>
      )}
      {error !== null && (
        <p className="px-1 text-[10.5px] text-destructive">{error}</p>
      )}

      {confirm !== null && (
        <Modal
          title={t('删除记录')}
          subtitle={t('删除后不可恢复，正文文件会一并清理')}
          onClose={() => setConfirm(null)}
          footer={
            <>
              <Button variant="ghost" size="sm" onClick={() => setConfirm(null)}>
                {t('取消')}
              </Button>
              <Button
                variant="destructive"
                size="sm"
                onClick={() => {
                  dispatch(
                    activityActions.deleteRequested({
                      taskId: task.id,
                      kind: confirm.kind,
                      id: confirm.id,
                    }),
                  )
                  setConfirm(null)
                }}
              >
                {t('删除')}
              </Button>
            </>
          }
        >
          <p className="text-[12.5px]">{t('确定删除「{{label}}」？', { label: confirm.label })}</p>
        </Modal>
      )}

      {dialog?.kind === 'memo' && (
        <MemoDialog taskId={task.id} memo={dialog.memo} onClose={() => setDialog(null)} />
      )}
      {dialog?.kind === 'submission' && (
        <SubmissionDialog taskId={task.id} onClose={() => setDialog(null)} />
      )}
      {dialog?.kind === 'review' && (
        <ReviewDialog taskId={task.id} onClose={() => setDialog(null)} />
      )}
      {dialog?.kind === 'read-memo' && (
        <BodyDialog
          title={dialog.memo.title}
          uri={activityUri(workspaceId, task.id, 'memo', dialog.memo.id)}
          load={() => fetchMemoBody(dialog.memo.id)}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.kind === 'read-review' && (
        <BodyDialog
          title={t('评论 · {{name}}', { name: dialog.review.actor.name })}
          uri={activityUri(workspaceId, task.id, 'review', dialog.review.id)}
          load={() => fetchReviewBody(dialog.review.id)}
          onClose={() => setDialog(null)}
        />
      )}
    </div>
  )
}
