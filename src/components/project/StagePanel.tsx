/**
 * Stage 页签：读取工作区根目录 `Stage/*.md`，按时间排序、分页展开并打开正文。
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { ScrollText } from 'lucide-react'
import { BodyDialog } from '@/components/activity/BodyDialog'
import { fetchStageBody, fetchStages } from '@/api/repo'
import { useT } from '@/i18n'
import type { StageFile } from '@/shared/repoApi'
import { Hint, PanelShell, PanelToolbar, SortToggle, stamp } from './ProjectPanels'

/** Stage 列表默认展示条数，其余按需展开（参照 Tiny-Todo Stages 的 Show remaining）。 */
const STAGE_PREVIEW = 10

/** Stage：读取工作区根目录 `Stage/*.md`。 */
export function StagePanel() {
  const { t } = useT()
  const [stages, setStages] = useState<StageFile[]>([])
  const [loading, setLoading] = useState(true)
  const [reading, setReading] = useState<StageFile | null>(null)
  const [descending, setDescending] = useState(true)
  const [expanded, setExpanded] = useState(false)

  const load = useCallback((): void => {
    setLoading(true)
    void fetchStages()
      .then(setStages)
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const sorted = useMemo(() => {
    const copy = [...stages]
    copy.sort((a, b) => (descending ? -1 : 1) * a.updatedAt.localeCompare(b.updatedAt))
    return copy
  }, [descending, stages])
  const visible = expanded ? sorted : sorted.slice(0, STAGE_PREVIEW)

  return (
    <PanelShell
      icon={ScrollText}
      title="Stage"
      hint={t('阶段总结 · {{n}}', { n: stages.length })}
      onRefresh={load}
    >
      {loading ? (
        <Hint>{t('正在读取 Stage 文件夹…')}</Hint>
      ) : stages.length === 0 ? (
        <Hint>
          {t('工作区根目录下没有 `Stage/*.md`。把阶段文档放到 `&lt;workspace&gt;/Stage/` 后会显示在这里。')}
        </Hint>
      ) : (
        <>
          <PanelToolbar>
            <span className="text-[11px] text-muted-foreground/80 tabular-nums">
              STAGES · {stages.length}
            </span>
            <SortToggle descending={descending} onChange={setDescending} />
          </PanelToolbar>

          <ul className="flex flex-col divide-y divide-border/60">
            {visible.map((stage) => (
              <li key={stage.name}>
                <button
                  type="button"
                  onClick={() => setReading(stage)}
                  className="group flex w-full items-start gap-3 rounded-lg px-2 py-2.5 text-left transition-colors hover:bg-accent/55"
                >
                  <span className="mt-0.5 shrink-0 text-[10px] tabular-nums text-muted-foreground/60">
                    {stamp(stage.updatedAt)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-medium">{stage.title}</p>
                    <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-5 text-muted-foreground">
                      {stage.summary}
                    </p>
                  </div>
                  <span className="mt-0.5 shrink-0 font-mono text-[9.5px] text-muted-foreground/60">
                    {stage.name}
                  </span>
                </button>
              </li>
            ))}
          </ul>

          {sorted.length > STAGE_PREVIEW && (
            <button
              type="button"
              onClick={() => setExpanded((value) => !value)}
              className="mt-1 w-full rounded-lg py-2 text-center text-[11px] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              {expanded
                ? t('收起其余阶段')
                : t('展开其余 {{n}} 项', { n: sorted.length - STAGE_PREVIEW })}
            </button>
          )}
        </>
      )}

      {reading !== null && (
        <BodyDialog
          title={reading.title}
          uri={`Stage/${reading.name}`}
          load={() => fetchStageBody(reading.name)}
          onClose={() => setReading(null)}
        />
      )}
    </PanelShell>
  )
}
