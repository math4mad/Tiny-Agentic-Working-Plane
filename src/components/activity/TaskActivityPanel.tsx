/**
 * 任务详情里的协作区：备忘录、提交信息、评论与时间轴。
 *
 * 四条链路都以 URI 呈现：每条记录悬停可复制自己的 `workingplane://…` 地址，
 * 长正文（备忘录 / 详细评论）通过 URI 按需加载。
 */
import { useEffect, useState, type ReactNode } from 'react'
import {
  ArrowUpRight,
  Check,
  History,
  Link2,
  MessageCircle,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react'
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
  type Submission,
} from '@/domain/activity'
import type { Task } from '@/domain/task'
import { copyToClipboard } from '@/lib/taskLink'
import { cn } from '@/lib/utils'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { activityActions } from '@/store/activitySlice'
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

/** 时间戳 → `MM-DD HH:mm`。 */
function stamp(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  const pad = (value: number): string => String(value).padStart(2, '0')
  return `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

/** 小节标题：图标 + 名称 + 右侧操作。 */
function SectionHeader({
  icon,
  title,
  action,
}: {
  icon: typeof Pencil
  title: string
  action?: ReactNode
}) {
  const Icon = icon
  return (
    <div className="flex items-center justify-between gap-2 pb-1">
      <span className="flex items-center gap-1.5 text-[12px] font-medium text-foreground/90">
        <Icon className="size-3.5 text-muted-foreground" />
        {title}
      </span>
      {action}
    </div>
  )
}

/** 虚线胶囊按钮，与草图里的「+ 添加」一致。 */
function AddButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-0.5 rounded-full border border-dashed border-border px-2 py-0.5 text-[10.5px] text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground"
    >
      <Plus className="size-2.5" />
      {label}
    </button>
  )
}

/** 复制某条记录的 URI；图标按钮，成功短暂变勾。 */
function CopyUriButton({ uri }: { uri: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <button
      type="button"
      aria-label="复制 URI"
      title={uri}
      onClick={(event) => {
        event.stopPropagation()
        void copyToClipboard(uri).then((ok) => {
          if (!ok) return
          setCopied(true)
          window.setTimeout(() => setCopied(false), 1200)
        })
      }}
      className="flex size-4.5 shrink-0 items-center justify-center rounded text-muted-foreground/40 transition-colors hover:bg-accent hover:text-foreground"
    >
      {copied ? <Check className="size-2.5 text-emerald-600" /> : <Link2 className="size-2.5" />}
    </button>
  )
}

/** 星级展示。 */
function Stars({ rating }: { rating: number }) {
  return (
    <span className="shrink-0 text-[9.5px] tracking-tight text-amber-500">
      {'★'.repeat(rating)}
      <span className="text-muted-foreground/30">{'★'.repeat(Math.max(0, 5 - rating))}</span>
    </span>
  )
}

/** 提交行：压缩为一行，悬停展开机器与说明。 */
function SubmissionRow({
  submission,
  uri,
  onDelete,
}: {
  submission: Submission
  uri: string
  onDelete: () => void
}) {
  return (
    <div className="group rounded-md px-1.5 py-1 transition-colors hover:bg-accent/45">
      <div className="flex min-w-0 items-center gap-1.5 text-[11.5px]">
        <span className="shrink-0">{actorEmoji(submission.actor)}</span>
        <span className="truncate font-medium">{actorLabel(submission.actor)}</span>
        {submission.hash.length > 0 && (
          <code className="max-w-24 shrink-0 truncate rounded bg-muted px-1 font-mono text-[10px] text-muted-foreground">
            {submission.hash}
          </code>
        )}
        <span className="ml-auto shrink-0 text-[10px] text-muted-foreground/80">
          {stamp(submission.createdAt)}
        </span>
        <CopyUriButton uri={uri} />
        <button
          type="button"
          aria-label="删除提交记录"
          onClick={onDelete}
          className="flex size-4.5 shrink-0 items-center justify-center rounded text-muted-foreground/40 transition-colors hover:bg-destructive/10 hover:text-destructive"
        >
          <Trash2 className="size-2.5" />
        </button>
      </div>
      <div className="mt-0.5 hidden flex-wrap gap-x-2 text-[10px] text-muted-foreground/80 group-hover:flex">
        <span>机器：{submission.machine.length > 0 ? submission.machine : '未填写'}</span>
        {submission.note.length > 0 && <span className="min-w-0 truncate">说明：{submission.note}</span>}
      </div>
    </div>
  )
}

/** 时间轴节点的颜色。 */
const TIMELINE_DOT: Record<string, string> = {
  created: 'bg-muted-foreground/40',
  memo: 'bg-primary/60',
  submission: 'bg-sky-500',
  review: 'bg-amber-500',
  completed: 'bg-emerald-500',
}

/** 协作记录区：四个小节 + 三个编辑弹层。 */
export function TaskActivityPanel({ task, workspaceId }: TaskActivityPanelProps) {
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

  const timeline = timelineFor(task, activity, workspaceId)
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
          title="Memo 备忘录"
          action={<AddButton label="添加备忘录" onClick={() => setDialog({ kind: 'memo' })} />}
        />
        {activity.memos.length === 0 ? (
          <p className="px-1.5 py-1 text-[11px] text-muted-foreground/60">
            还没有备忘录，添加上下文资料或调研结论。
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
                  aria-label={`编辑备忘录 ${memo.title}`}
                  onClick={() => setDialog({ kind: 'memo', memo })}
                  className="flex size-4.5 shrink-0 items-center justify-center rounded text-muted-foreground/60 hover:bg-accent hover:text-foreground"
                >
                  <Pencil className="size-2.5" />
                </button>
                <button
                  type="button"
                  aria-label={`删除备忘录 ${memo.title}`}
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
          title="提交信息"
          action={<AddButton label="记录提交" onClick={() => setDialog({ kind: 'submission' })} />}
        />
        {activity.submissions.length === 0 ? (
          <p className="px-1.5 py-1 text-[11px] text-muted-foreground/60">
            还没有提交记录；完成后回填 hash、提交人与机器。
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
                    label: `提交 ${submission.hash || actorLabel(submission.actor)}`,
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
          title="评论"
          action={<AddButton label="新增评论" onClick={() => setDialog({ kind: 'review' })} />}
        />
        {activity.reviews.length === 0 ? (
          <p className="px-1.5 py-1 text-[11px] text-muted-foreground/60">
            还没有评论；可自评或邀请人类 / Agent 评审。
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
                    {review.kind === 'short' ? '简短' : '详细'}
                  </Badge>
                  <span className="ml-auto shrink-0 text-[10px] text-muted-foreground/80">
                    {stamp(review.createdAt)}
                  </span>
                  <CopyUriButton uri={activityUri(workspaceId, task.id, 'review', review.id)} />
                  <button
                    type="button"
                    aria-label="删除评论"
                    onClick={() =>
                      setConfirm({
                        kind: 'review',
                        id: review.id,
                        label: `${review.actor.name} 的 ${review.rating} 分评论`,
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
                    查看全文
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 时间轴 */}
      <section>
        <SectionHeader icon={History} title="时间轴" />
        {empty && task.completedAt === null ? (
          <p className="px-1.5 py-1 text-[11px] text-muted-foreground/60">
            出现备忘录、提交或评论后，这里会按时间串联整条链路。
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
        <p className="px-1 text-[10.5px] text-muted-foreground">正在加载协作记录…</p>
      )}
      {error !== null && (
        <p className="px-1 text-[10.5px] text-destructive">{error}</p>
      )}

      {confirm !== null && (
        <Modal
          title="删除记录"
          subtitle="删除后不可恢复，正文文件会一并清理"
          onClose={() => setConfirm(null)}
          footer={
            <>
              <Button variant="ghost" size="sm" onClick={() => setConfirm(null)}>
                取消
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
                删除
              </Button>
            </>
          }
        >
          <p className="text-[12.5px]">确定删除「{confirm.label}」？</p>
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
          title={`评论 · ${dialog.review.actor.name}`}
          uri={activityUri(workspaceId, task.id, 'review', dialog.review.id)}
          load={() => fetchReviewBody(dialog.review.id)}
          onClose={() => setDialog(null)}
        />
      )}
    </div>
  )
}
