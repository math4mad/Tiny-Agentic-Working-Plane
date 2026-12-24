/**
 * 参与者编辑器：Agent（🤖，需要模型 id）或 Human（👨‍💻）。
 */
import type { Actor } from '@/domain/activity'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useT } from '@/i18n'
import { cn } from '@/lib/utils'

/** 参与者编辑器属性。 */
export interface ActorFieldsProps {
  actor: Actor
  onChange: (actor: Actor) => void
}

/** 切换 Agent / Human，并编辑名称与模型 id。 */
export function ActorFields({ actor, onChange }: ActorFieldsProps) {
  const { t } = useT()
  const setKind = (kind: Actor['kind']): void => {
    onChange({
      kind,
      name: kind === 'agent' ? 'Agent' : 'Human',
      modelId: null,
    })
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-1">
        <Button
          type="button"
          size="xs"
          variant={actor.kind === 'agent' ? 'secondary' : 'ghost'}
          className={cn('gap-1', actor.kind === 'agent' && 'font-medium')}
          onClick={() => setKind('agent')}
        >
          🤖 Agent
        </Button>
        <Button
          type="button"
          size="xs"
          variant={actor.kind === 'human' ? 'secondary' : 'ghost'}
          className={cn('gap-1', actor.kind === 'human' && 'font-medium')}
          onClick={() => setKind('human')}
        >
          👨‍💻 Human
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <label className="flex flex-col gap-1 text-[11px] text-muted-foreground">
          {t('名称')}
          <Input
            value={actor.name}
            onChange={(event) => onChange({ ...actor, name: event.target.value })}
            placeholder={actor.kind === 'agent' ? t('Agent 名称') : t('姓名')}
            className="text-[13px]"
          />
        </label>

        {actor.kind === 'agent' ? (
          <label className="flex flex-col gap-1 text-[11px] text-muted-foreground">
            {t('模型 id')}
            <Input
              value={actor.modelId ?? ''}
              onChange={(event) =>
                onChange({ ...actor, modelId: event.target.value === '' ? null : event.target.value })
              }
              placeholder={t('例如：claude-sonnet-4.5')}
              className="text-[13px]"
            />
          </label>
        ) : (
          <div className="flex flex-col justify-end pb-1.5 text-[10.5px] text-muted-foreground/70">
            {t('Human 提交不需要模型 id')}
          </div>
        )}
      </div>
    </div>
  )
}
