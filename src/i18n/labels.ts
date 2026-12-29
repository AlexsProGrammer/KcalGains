/**
 * One place that turns stored values such as `lose-fat` or `offseason` into texts.
 */
import type { Dictionary } from '@/i18n/en'
import { presetTexts } from '@/i18n/shared'
import type { MicronutrientKey } from '@/services/micronutrientTargetService'
import type { TrainingPreset } from '@/services/sportsPeriodizationService'

export function getLabels(t: Dictionary) {
  return {
    sportType: {
      strength: t.more.sportStrength,
      hypertrophy: t.more.sportHypertrophy,
      cardio: t.more.sportCardio,
      mma: t.more.sportMma,
      combat_sport: t.more.sportCombat,
      endurance: t.more.sportEndurance,
      rest: t.more.sportRest,
    },
    intensity: { low: t.more.intensityLow, moderate: t.more.intensityModerate, high: t.more.intensityHigh },
    phase: {
      offseason: t.more.phaseOffseason,
      competition_prep: t.more.phaseCompetitionPrep,
      competition: t.more.phaseCompetition,
      recovery: t.more.phaseRecovery,
    },
    goal: {
      'lose-fat': t.more.goalLoseFat,
      maintain: t.more.goalMaintain,
      'gain-muscle': t.more.goalGainMuscle,
      recomp: t.more.goalRecomp,
      athletic: t.more.goalAthletic,
    },
    activity: {
      sedentary: t.more.actSedentary,
      light: t.more.actLight,
      moderate: t.more.actModerate,
      active: t.more.actActive,
      athlete: t.more.actAthlete,
    },
    diet: {
      standard: t.more.dietStandard,
      ketogenic: t.more.dietKetogenic,
      diabetic_friendly: t.more.dietDiabetic,
      low_fodmap: t.more.dietLowFodmap,
    },
    category: {
      chest: t.more.catChest,
      back: t.more.catBack,
      legs: t.more.catLegs,
      shoulders: t.more.catShoulders,
      arms: t.more.catArms,
      core: t.more.catCore,
      cardio: t.more.catCardio,
    },
    targetSource: { goal: t.common.byGoal, manual: t.common.byManual },
    bmiClass: t.progress.bmiClass,
    accent: {
      emerald: t.more.accentEmerald,
      lime: t.more.accentLime,
      teal: t.more.accentTeal,
      cyan: t.more.accentCyan,
      violet: t.more.accentViolet,
      amber: t.more.accentAmber,
      rose: t.more.accentRose,
      blue: t.more.accentBlue,
    },
    micronutrient: t.micro satisfies Record<MicronutrientKey, string>,
  }
}

/** For values that may be free text, such as a sport type from an old backup. */
export const labelOf = (labels: Readonly<Record<string, string>>, value: string): string => labels[value] ?? value

type PresetField = 'label' | 'description' | 'notes'

/** A built-in preset follows the language until its text is changed. */
export function presetText(t: Dictionary, preset: { id: string } & Partial<Pick<TrainingPreset, PresetField>>, field: PresetField = 'label'): string {
  const value = preset[field] ?? ''
  const id = preset.id as keyof Dictionary['presets']
  if (!Object.prototype.hasOwnProperty.call(presetTexts.en, id)) return value
  return value === presetTexts.en[id][field] || value === presetTexts.de[id][field] ? t.presets[id][field] : value
}
