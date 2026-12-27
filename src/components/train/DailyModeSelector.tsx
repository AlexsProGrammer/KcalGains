import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Dumbbell, HeartPulse, MoonStar, Trophy } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { db } from '@/db'
import { useSettings } from '@/hooks/useSettings'
import { useT } from '@/i18n'
import { type TrainingDayContext } from '@/types'
import { useToday } from '@/hooks/useToday'
import { toDateKey } from '@/utils/dates'

type QuickMode = Extract<TrainingDayContext['sportType'], 'strength' | 'mma' | 'cardio' | 'rest'>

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

const defaultContext = (mode: string, date: string): TrainingDayContext => ({
  id: `training-context-${date}`,
  date,
  sportType: mode,
  intensity: mode === 'rest' ? 'low' : 'moderate',
  durationMinutes: mode === 'rest' ? 0 : 60,
  seasonPhase: mode === 'rest' ? 'recovery' : 'offseason',
  createdAt: new Date().toISOString(),
})

export function DailyModeSelector() {
  const { t } = useT()
  const { settings } = useSettings()
  const today = useToday()
  const existing = useLiveQuery(() => db.trainingContext.where('date').equals(today).first(), [today])
  const [selected, setSelected] = useState<string>('rest')

  const modes = useMemo(() => {
    const configured = settings.trainingModes ?? []
    return [...configured.map((mode) => ({ key: mode.sportType, label: mode.label, icon: Dumbbell }))]
  }, [settings.trainingModes])

  useEffect(() => {
    const sportType = existing?.sportType ?? 'rest'
    setSelected(sportType)
  }, [existing])

  const current = useMemo(() => existing ?? defaultContext(selected, today), [existing, selected, today])

  async function applyMode(mode: string) {
    const preset = settings.trainingModes.find((entry) => entry.sportType === mode)
    const next: TrainingDayContext = {
      ...defaultContext(mode, toDateKey()),
      customMode: preset,
    }
    await db.trainingContext.put(next)
    setSelected(mode)
  }

  return (
    <Card>
      <CardHeader icon={<Dumbbell />} title={t.train.todayMode} />
      <CardContent className="space-y-4">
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
          <div className="font-medium text-ink-hi">{current.sportType === 'rest' ? t.train.restDay : `${t.train.todayPrefix} ${current.sportType}`}</div>
          <div className="mt-1 text-xs text-ink-mid">
            {t.train.modeMinutes.replace('{minutes}', String(current.durationMinutes)).replace('{intensity}', current.intensity).replace('{phase}', current.seasonPhase)}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
