import type { useT } from '@/i18n'
import { presetText } from '@/i18n/labels'
import { findPreset } from '@/services/sportsPeriodizationService'
import type { AppSettings, TrainingPlanDay } from '@/types'

type T = ReturnType<typeof useT>['t']

export const weekdayLabel = (t: T, key: TrainingPlanDay['dayKey']) => t.train.weekdays[key]

export function modeLabel(t: T, modes: AppSettings['trainingModes'], mode: string): string {
  if (mode === 'rest') return t.train.rest
  const preset = findPreset(modes, mode)
  return preset ? presetText(t, preset) : mode
}
