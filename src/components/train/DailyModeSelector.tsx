import { useMemo, type ReactNode } from 'react'
import { Dumbbell, HeartPulse, MoonStar, Trophy } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { db } from '@/db'
import { useSettings } from '@/hooks/useSettings'
import { useT } from '@/i18n'
import { useDayContext } from '@/hooks/useDayContext'
import { useDaySummary } from '@/hooks/useDaySummary'
import { TargetCalculation } from '@/components/targets/TargetCalculation'
import { resolvePreset } from '@/services/sportsPeriodizationService'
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
    return configured.map((mode) => ({ key: mode.id, label: mode.label, icon: Dumbbell }))
  }, [settings.trainingModes])

  const current = day?.context ?? contextForMode(today, 'rest')
  const preset = resolvePreset(settings.trainingModes, current)
  const selected = preset?.id ?? current.sportType
  const summary = useDaySummary(today)
  const hydrationMl = summary.status === 'ready' ? summary.training?.hydrationMl : preset?.hydrationMl
  const shown = preset ?? current

  async function applyMode(mode: string) {
    const date = toDateKey()
    const chosen = settings.trainingModes.find((entry) => entry.id === mode)
    const context = contextForMode(date, chosen?.sportType ?? mode)
    await db.trainingContext.put(chosen
      ? { ...context, presetId: chosen.id, intensity: chosen.intensity, durationMinutes: chosen.durationMinutes, seasonPhase: chosen.seasonPhase, customMode: chosen }
      : context)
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
          <div className="font-medium text-ink-hi">{(preset?.sportType ?? current.sportType) === 'rest' ? t.train.restDay : `${t.train.todayPrefix} ${preset?.label ?? current.sportType}`}</div>
          <div className="mt-1 text-xs text-ink-mid">
            {t.train.modeMinutes.replace('{minutes}', String(shown.durationMinutes)).replace('{intensity}', shown.intensity).replace('{phase}', shown.seasonPhase)}
          </div>
          {hydrationMl ? <div className="mt-1 text-xs">{t.targets.hydration.replace('{ml}', String(hydrationMl))}</div> : null}
          <div className="mt-1"><TargetCalculation summary={summary} /></div>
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
