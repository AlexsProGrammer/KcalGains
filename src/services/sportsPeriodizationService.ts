import type { AppSettings, TrainingDayContext } from '@/types'

export type TrainingPreset = AppSettings['trainingModes'][number]

/** By id, then by sport type, which is what older plans and days store. */
export function findPreset(modes: TrainingPreset[], key: string | undefined): TrainingPreset | undefined {
  return modes.find((mode) => mode.id === key) ?? modes.find((mode) => mode.sportType === key)
}

/**
 * The preset of a day. The current preset wins over the copy stored with the day,
 * which covers presets deleted since. A day without context is a rest day.
 */
export function resolvePreset(modes: TrainingPreset[], context: TrainingDayContext | null | undefined): TrainingPreset | undefined {
  if (!context) return findPreset(modes, 'rest')
  const id = context.presetId ?? context.customMode?.id
  return modes.find((mode) => mode.id === id) ?? context.customMode ?? findPreset(modes, context.sportType)
}

/** Calories, protein and fat are the preset's inputs; carbs are what is left of the calories. */
export function presetCarbs(preset: Pick<TrainingPreset, 'caloriesDelta' | 'proteinDelta' | 'fatDelta'>): number {
  return Math.round((preset.caloriesDelta - preset.proteinDelta * 4 - preset.fatDelta * 9) / 4)
}
