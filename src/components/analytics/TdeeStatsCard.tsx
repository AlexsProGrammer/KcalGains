import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { showToast } from '@/components/ui/toastStore'
import { updateProfile } from '@/db/profileRepository'
import { useDayData } from '@/hooks/useDaySummary'
import { useT } from '@/i18n'
import { getDayPreset, sumMeals, usesAutomaticTargets } from '@/services/daySummaryService'
import { calculateEnergyNeeds } from '@/services/energyNeedsService'
import { computeMeasuredTdee, TDEE_REQUIRED_DAYS, TDEE_REQUIRED_WEIGHT_SPAN, TDEE_WINDOW_DAYS } from '@/services/tdeeEngineService'
import { getWeightForDate } from '@/services/weightService'
import { addDays } from '@/utils/dates'

export function TdeeStatsCard() {
  const { t, formatNumber } = useT()
  const data = useDayData()
  if (!data) return null

  const { profile, settings, today } = data
  const weightKg = getWeightForDate(data.weights, profile, settings, today)

  if (!profile?.heightCm || !profile.birthYear || !profile.sex || !weightKg) {
    return <Card><CardHeader title={t.progress.adaptiveTdee} /><CardContent><p className="text-sm text-ink-mid">{t.targets.completeText}</p></CardContent></Card>
  }

  const result = computeMeasuredTdee({
    weights: data.weights,
    caloriesByDate: new Map([...data.mealsByDate].map(([date, meals]) => [date, sumMeals(meals).calories])),
    bmr: calculateEnergyNeeds(profile, weightKg).bmr,
    today,
  })

  async function useMeasured(kcal: number) {
    // The measured value contains training; its share is stored so that it is not added twice.
    let training = 0
    for (let offset = 1; offset <= TDEE_WINDOW_DAYS; offset += 1) {
      training += getDayPreset(data!, addDays(today, -offset))?.caloriesDelta ?? 0
    }
    await updateProfile({ measuredTdee: { kcal, trainingKcalPerDay: Math.max(0, Math.round(training / TDEE_WINDOW_DAYS)) } })
    showToast(t.targets.measuredSaved)
  }

  return (
    <Card>
      <CardHeader title={t.progress.adaptiveTdee} />
      <CardContent className="space-y-3 text-sm text-ink-mid">
        {result.tdee === null ? (
          <>
            <p className="text-lg font-semibold text-ink-hi">{t.progress.waitingForData}</p>
            <p>{t.targets.measuredNeedDays.replace('{done}', String(Math.min(result.completeDays, TDEE_REQUIRED_DAYS))).replace('{required}', String(TDEE_REQUIRED_DAYS))}</p>
            <p>{t.targets.measuredNeedSpan.replace('{done}', String(Math.min(result.weightSpanDays, TDEE_REQUIRED_WEIGHT_SPAN))).replace('{required}', String(TDEE_REQUIRED_WEIGHT_SPAN))}</p>
            <p className="text-xs">{t.targets.measuredExplain.replace('{window}', String(TDEE_WINDOW_DAYS))}</p>
          </>
        ) : (
          <>
            <p className="num text-3xl font-bold text-ink-hi">{t.progress.kcalPerDay.replace('{value}', formatNumber(result.tdee))}</p>
            <p className="num">{result.weeklyWeightDeltaKg >= 0 ? '+' : ''}{formatNumber(result.weeklyWeightDeltaKg, { maximumFractionDigits: 2 })} kg/week</p>
          </>
        )}
        {profile.measuredTdee ? <p>{t.targets.measuredInUse.replace('{kcal}', formatNumber(profile.measuredTdee.kcal))}</p> : null}
        <div className="flex flex-wrap gap-2">
          {result.tdee !== null && result.tdee > 0 && usesAutomaticTargets(settings) ? (
            <Button type="button" onClick={() => void useMeasured(result.tdee!)}>{t.targets.useMeasured}</Button>
          ) : null}
          {profile.measuredTdee ? (
            <Button type="button" variant="secondary" onClick={() => void updateProfile({ measuredTdee: undefined }).then(() => showToast(t.targets.calculatedSaved))}>
              {t.targets.useCalculated}
            </Button>
          ) : null}
        </div>
      </CardContent>
    </Card>
  )
}
