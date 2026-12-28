import { useMemo, type ReactNode } from 'react'
import { Dumbbell, HeartPulse, MoonStar, Trophy } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { db } from '@/db'
import { useSettings } from '@/hooks/useSettings'
import { useT } from '@/i18n'
import { useDayContext } from '@/hooks/useDayContext'
import { contextForMode } from '@/services/plannedDay'
import { useToday } from '@/hooks/useToday'
import { toDateKey } from '@/utils/dates'

const defaultBuiltinModes = [
  { key: 'strength', icon: Dumbbell },
  { key: 'mma', icon: Trophy },
  { key: 'cardio', icon: HeartPulse },
  { key: 'rest', icon: MoonStar },
] as const

function builtinLabel(t: ReturnType<typeof useT>['t'], key: string): string {
  const map: Record<string, string> = {
    strength: t.more.sportStrength,
    mma: t.more.sportMma,
    cardio: t.more.sportCardio,
    rest: t.more.sportRest,
  }
  return map[key] ?? key
}

export function DailyModeSelector({ children }: { children?: ReactNode }) {
  const { t } = useT()
  const { settings } = useSettings()
  const today = useToday()
  const day = useDayContext(today)

  const modes = useMemo(() => {
    const configured = settings.trainingModes ?? []
    return [...configured.map((mode) => ({ key: mode.sportType, label: mode.label, icon: Dumbbell }))]
  }, [settings.trainingModes])

  const current = day?.context ?? contextForMode(today, 'rest')
  const selected = current.sportType

  async function applyMode(mode: string) {
    const date = toDateKey()
    const preset = settings.trainingModes.find((entry) => entry.sportType === mode)
    await db.trainingContext.put({ ...contextForMode(date, mode), customMode: preset })
  }

  return (
    <Card>
      <CardHeader icon={<Dumbbell />} title={children ? t.train.todaySession : t.train.todayMode} />
      <CardContent className="space-y-4">
        {children}
        <div className="flex flex-wrap gap-2">
          {modes.length > 0 ? modes.map(({ key, label, icon: Icon }) => (
            <Button
              key={key}
              type="button"
              size="sm"
              variant={selected === key ? 'tonal' : 'secondary'}
              onClick={() => void applyMode(key)}
            >
              <Icon className="mr-2 h-4 w-4" />
              {label}
            </Button>
          )) : defaultBuiltinModes.map(({ key, icon: Icon }) => (
            <Button
              key={key}
              type="button"
              size="sm"
              variant={selected === key ? 'tonal' : 'secondary'}
              onClick={() => void applyMode(key)}
            >
              <Icon className="mr-2 h-4 w-4" />
              {builtinLabel(t, key)}
            </Button>
          ))}
        </div>

        <div className="rounded-xl border border-line bg-surface-0 p-3 text-sm text-ink-mid">
          <div className="font-medium text-ink-hi">{current.sportType === 'rest' ? t.train.restDay : `${t.train.todayPrefix} ${modes.find((mode) => mode.key === current.sportType)?.label ?? current.sportType}`}</div>
          <div className="mt-1 text-xs text-ink-mid">
            {t.train.modeMinutes.replace('{minutes}', String(current.durationMinutes)).replace('{intensity}', current.intensity).replace('{phase}', current.seasonPhase)}
          </div>
          {day?.isManual && day.hasPlan ? (
            <Button type="button" size="sm" variant="ghost" className="mt-2" onClick={() => void db.trainingContext.where('date').equals(toDateKey()).delete()}>
              {t.train.backToPlan}
            </Button>
          ) : null}
        </div>
      </CardContent>
    </Card>
  )
}
