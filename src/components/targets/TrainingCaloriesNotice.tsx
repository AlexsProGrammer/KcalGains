import { presetText } from '@/i18n/labels'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Field, SelectInput } from '@/components/ui/field'
import { updateProfile } from '@/db/profileRepository'
import { updateSettings } from '@/db/settingsRepository'
import { useDayData } from '@/hooks/useDaySummary'
import { useT } from '@/i18n'
import { calculateEnergyNeeds } from '@/services/energyNeedsService'
import { getWeightForDate } from '@/services/weightService'
import type { ActivityLevel } from '@/types'

const DAILY_LEVELS = ['sedentary', 'light', 'moderate', 'active'] as const

/** Explains the change to existing users and offers the other way of counting. */
export function TrainingCaloriesNotice() {
  const { t, format } = useT()
  const data = useDayData()
  const [picked, setPicked] = useState<ActivityLevel | null>(null)

  if (!data?.settings.trainingCaloriesNotice || !data.profile) return null

  const { profile, settings } = data
  // Their level contained sport, so daily life alone is usually lower.
  const level = picked ?? (profile.activityLevel === 'sedentary' || profile.activityLevel === 'light' ? 'sedentary' : 'light')
  const weightKg = getWeightForDate(data.weights, profile, settings, data.today)
  const preset = settings.trainingModes.find((mode) => mode.sportType !== 'rest')
  const complete = Boolean(weightKg && profile.heightCm && profile.birthYear && profile.sex && settings.moduleChaining && settings.autoTargetsFromGoal)
  const now = complete ? calculateEnergyNeeds(profile, weightKg, 'included').recommendedIntake : 0
  const rest = complete ? calculateEnergyNeeds({ ...profile, activityLevel: level, measuredTdee: undefined }, weightKg, 'separate').recommendedIntake : 0

  async function switchToSeparate() {
    await updateProfile({ activityLevel: level, measuredTdee: undefined })
    await updateSettings({ trainingCalories: 'separate', trainingCaloriesNotice: false })
  }

  return (
    <Card>
      <CardHeader title={t.targets.noticeTitle} />
      <CardContent className="space-y-3 text-sm text-ink-mid">
        <p>{t.targets.noticeText}</p>
        <Field label={t.targets.dailyActivityLabel}>
          <SelectInput value={level} onChange={(event) => setPicked(event.target.value as ActivityLevel)}>
            {DAILY_LEVELS.map((value) => <option key={value} value={value}>{t.targets.dailyActivity[value]}</option>)}
          </SelectInput>
        </Field>
        {complete && preset ? (
          <p className="num text-ink-hi">
            {t.targets.noticeNow.replace('{kcal}', format.energy(now))}{' '}
            {t.targets.noticeSeparate
              .replace('{rest}', format.energy(rest))
              .replace('{training}', format.energy(rest + preset.caloriesDelta))
              .replace('{label}', presetText(t, preset))}
          </p>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <Button type="button" onClick={() => void switchToSeparate()}>{t.targets.noticeSwitch}</Button>
          <Button type="button" variant="secondary" onClick={() => void updateSettings({ trainingCaloriesNotice: false })}>{t.targets.noticeKeep}</Button>
        </div>
      </CardContent>
    </Card>
  )
}
