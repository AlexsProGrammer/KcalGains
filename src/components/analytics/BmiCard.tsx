import { Activity, Scale } from 'lucide-react'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { useT } from '@/i18n'
import { useBodyMetrics } from '@/hooks/useBodyMetrics'
import { CompleteProfileCard } from '@/components/targets/CompleteProfileCard'

export function BmiCard() {
  const { t, format } = useT()
  const metrics = useBodyMetrics()

  if (metrics.isLoading) return null
  const { profile, weightKg, bmi, idealRange } = metrics
  if (!profile || !weightKg || bmi === undefined || !idealRange) return <CompleteProfileCard />

  const activity = metrics.trainingCalories === 'separate'
    ? t.targets.dailyActivity[profile.activityLevel]
    : t.onboarding.activity[profile.activityLevel]

  return (
    <Card>
      <CardHeader icon={<Scale />} title={t.progress.bodyMetrics} />
      <CardContent className="space-y-3">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-3xl font-bold text-slate-100">{format.bodyWeight(bmi)}</p>
            <p className="text-sm text-slate-400">{t.progress.bmi} · {metrics.bmiLabel ? t.progress.bmiClass[metrics.bmiLabel] : ''}</p>
          </div>
          {metrics.todayCalories === undefined ? null : (
            <span className="rounded-full bg-accent/10 px-2 py-1 text-xs font-medium text-accent-text">
              {t.progress.kcalPerDay.replace('{value}', format.energy(metrics.todayCalories))}
            </span>
          )}
        </div>

        <div className="grid gap-2 rounded-md border border-slate-800 bg-slate-950/60 p-3 text-sm text-slate-300 sm:grid-cols-2">
          <div>
            <p className="text-slate-400">{t.progress.weight}</p>
            <p className="font-semibold text-slate-100">{format.bodyWeight(weightKg)} kg</p>
          </div>
          <div>
            <p className="text-slate-400">{t.progress.idealRange}</p>
            <p className="font-semibold text-slate-100">{format.bodyWeight(idealRange.minKg)}–{format.bodyWeight(idealRange.maxKg)} kg</p>
          </div>
          <div>
            <p className="text-slate-400">{t.progress.bmr}</p>
            <p className="font-semibold text-slate-100">{metrics.bmr === undefined ? '–' : format.energy(metrics.bmr)} kcal</p>
          </div>
          <div>
            <p className="text-slate-400">{t.progress.tdee}</p>
            <p className="font-semibold text-slate-100">{metrics.tdee === undefined ? '–' : format.energy(metrics.tdee)} kcal</p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-400">
          <Activity className="h-3.5 w-3.5 text-accent-text" aria-hidden="true" />
          {t.progress.goal.replace('{goal}', t.onboarding.goal[profile.goal]).replace('{activity}', activity)}
        </div>
      </CardContent>
    </Card>
  )
}
