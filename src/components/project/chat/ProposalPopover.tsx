/**
 * 右侧任务栏上方的展开提案卡片：Problem / Context / Deliverables & Acceptance。
 */
import { motion } from 'motion/react'
import { X } from 'lucide-react'
import type { Task } from '@/domain/task'
import { useT, type TranslateFn, type TranslateTextFn } from '@/i18n'
import { PRIORITY_META, STATUS_META } from '@/lib/taskMeta'

/** 展开提案卡片属性。 */
export interface ProposalPopoverProps {
  /** 当前展开的任务卡。 */
  task: Task
  /** 所属项目名。 */
  projectName: string
  /** 所属 Area 名称。 */
  areaName: string
  /** 关闭浮层。 */
  onClose: () => void
}

/** 把任务内容整理成三块提案信息；没有备注时给出默认验收说明。 */
function proposalSections(
  task: Task,
  projectName: string,
  areaName: string,
  t: TranslateFn,
  tText: TranslateTextFn,
) {
  const contextLines = [
    t('项目：{{value}}', {
      value: `${projectName}${areaName.length > 0 ? ` · ${areaName}` : ''}`,
    }),
    t('状态：{{status}} · 优先级：{{priority}}', {
      status: tText(STATUS_META[task.status].label),
      priority: tText(PRIORITY_META[task.priority].label),
    }),
  ]
  if (task.tags.length > 0) contextLines.push(t('标签：{{tags}}', { tags: task.tags.join(' / ') }))
  if (task.notes.trim().length > 0) contextLines.push(task.notes.trim().slice(0, 120))
  return [
    {
      index: '1',
      title: t('问题 Problem'),
      lines: [task.title],
    },
    {
      index: '2',
      title: t('上下文 Context'),
      lines: contextLines,
    },
    {
      index: '3',
      title: t('待完成内容 Deliverables & Acceptance'),
      lines: [
        t('交付：{{title}}', { title: task.title }),
        t('验收：状态更新为已完成，并留下提交记录'),
        t('协作：讨论与结论写回任务活动流'),
      ],
    },
  ]
}

/** 浮在右侧任务栏上方的展开卡片。 */
export function ProposalPopover({ task, projectName, areaName, onClose }: ProposalPopoverProps) {
  const { t, tText } = useT()
  const sections = proposalSections(task, projectName, areaName, t, tText)
  return (
    <motion.aside
      initial={{ opacity: 0, y: -4, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -3, scale: 0.98 }}
      transition={{ duration: 0.14 }}
      aria-label="Proposal Task Card"
      className="absolute top-[6.25rem] right-3 z-30 w-64 overflow-hidden rounded-2xl border border-border/90 bg-card p-3 text-card-foreground shadow-xl"
    >
      <div className="flex items-center gap-2 border-b border-dashed border-border/70 pb-2">
        <span className="text-[11px] font-semibold">Proposal Task Card</span>
        <button
          type="button"
          onClick={onClose}
          aria-label={t('收起提案卡片')}
          className="ml-auto flex size-5 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          <X className="size-3" />
        </button>
      </div>
      <div className="mt-2 flex flex-col gap-2.5">
        {sections.map((section) => (
          <section key={section.index}>
            <p className="flex items-center gap-1.5 text-[11px] font-medium text-foreground/90">
              <span className="flex size-4 shrink-0 items-center justify-center rounded-full border border-primary/40 text-[9px] text-primary">
                {section.index}
              </span>
              {section.title}
            </p>
            <div className="mt-1 flex flex-col gap-0.5 pl-5 text-[10.5px] leading-4 text-muted-foreground">
              {section.lines.map((line, index) => (
                <p key={index} className="line-clamp-2 break-words">
                  · {line}
                </p>
              ))}
            </div>
          </section>
        ))}
      </div>
    </motion.aside>
  )
}
