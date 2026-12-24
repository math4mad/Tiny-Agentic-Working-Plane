/**
 * Project 视图的两个集合页签：
 * - 归档完成：列出项目内已完成任务（按完成时间倒序，可重新打开）；
 * - Pending 暂缓：列出提出但暂不执行的任务（bucket = pending）。
 */
import { useMemo } from 'react'
import { Archive, Clock3 } from 'lucide-react'
import { TaskRow } from '@/components/TaskRow'
import type { Task } from '@/domain/task'
import { sortTasks } from '@/domain/task'
import { useT } from '@/i18n'
import { useAppDispatch } from '@/store/hooks'
import { todoActions } from '@/store/todoSlice'
import { Hint, PanelShell } from './ProjectPanels'

/** 集合页签共用属性。 */
export interface ProjectCollectionProps {
  tasks: Task[]
  onOpen: (id: string) => void
}

/** 勾选 / 取消完成时写回状态；未完成时保留原归属桶。 */
function useToggleComplete() {
  const dispatch = useAppDispatch()
  return (task: Task, completed: boolean): void => {
    dispatch(
      todoActions.updateRequested({
        id: task.id,
        patch: { status: completed ? 'completed' : 'open' },
      }),
    )
  }
}

/** 归档完成页签：已完成任务记录。 */
export function ArchivePanel({ tasks, onOpen }: ProjectCollectionProps) {
  const { t } = useT()
  const toggle = useToggleComplete()
  const archived = useMemo(
    () => sortTasks(tasks.filter((task) => task.status === 'completed')),
    [tasks],
  )

  return (
    <PanelShell
      icon={Archive}
      title={t('归档完成')}
      hint={t('已完成任务 · {{n}}', { n: archived.length })}
    >
      {archived.length === 0 ? (
        <Hint>
          {t('还没有已完成任务。在看板或列表中勾选完成后，任务会归档到这里。')}
        </Hint>
      ) : (
        <div className="flex flex-col">
          {archived.map((task) => (
            <TaskRow
              key={task.id}
              task={task}
              selected={false}
              onSelect={onOpen}
              onToggle={toggle}
            />
          ))}
        </div>
      )}
    </PanelShell>
  )
}

/** Pending 暂缓页签：提出了但现在不需要执行的任务。 */
export function PendingPanel({ tasks, onOpen }: ProjectCollectionProps) {
  const { t } = useT()
  const toggle = useToggleComplete()
  const pending = useMemo(
    () => sortTasks(tasks.filter((task) => task.bucket === 'pending' && task.status !== 'completed')),
    [tasks],
  )

  return (
    <PanelShell
      icon={Clock3}
      title={t('Pending 暂缓')}
      hint={t('暂不执行 · {{n}}', { n: pending.length })}
    >
      {pending.length === 0 ? (
        <Hint>
          {t(
            '还没有 Pending 任务。在任务详情的「归属」选择 Pending 暂缓，或右键任务选择「移到 Pending 暂缓」。',
          )}
        </Hint>
      ) : (
        <div className="flex flex-col">
          {pending.map((task) => (
            <TaskRow
              key={task.id}
              task={task}
              selected={false}
              onSelect={onOpen}
              onToggle={toggle}
            />
          ))}
        </div>
      )}
    </PanelShell>
  )
}
