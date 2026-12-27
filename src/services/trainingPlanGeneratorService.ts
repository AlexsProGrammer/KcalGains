import trainingTemplates from '@/data/trainingTemplates.json'
import { TrainingPlanSchema } from '@/schemas/trainingPlan.schema'
import type { Profile } from '@/types'
import { addDays, getWeekStart, toDateKey } from '@/utils/dates'

export type TrainingPlanPreferences = {
  goal?: string
  sportType?: string
  frequency?: number
  weekStart?: string
  competitionDate?: string
}

const templates = trainingTemplates as Record<string, { label: string; days: Array<{ offset: number; focus: string; type: 'training' | 'rest'; durationMinutes: number }> }>

function normalizeSportType(sportType?: string): string {
  const normalized = (sportType ?? 'gym').toLowerCase()
  if (normalized === 'strength' || normalized === 'gym') return 'gym'
  if (normalized === 'combat_sport') return 'mma'
  return normalized
}

export function generateWeeklyPlan(profile: Partial<Profile> | null, preferences: TrainingPlanPreferences = {}) {
  const goal = (preferences.goal ?? profile?.goal ?? 'maintain').toLowerCase()
  const sportType = normalizeSportType(preferences.sportType ?? 'gym')
  const frequency = Math.min(7, Math.max(1, Number(preferences.frequency ?? 4)))
  const weekStart = preferences.weekStart ?? getWeekStart(toDateKey())

  const key = `${goal}+${sportType}+${frequency}d`
  const fallbackTemplate = templates[key] ?? templates[`${goal}+gym+${frequency}d`] ?? templates[`maintain+gym+${frequency}d`]

  if (!fallbackTemplate) {
    const plan = Array.from({ length: 7 }, (_, index) => ({
      day: addDays(weekStart, index),
      sportType: index % 2 === 0 ? sportType : 'rest',
      focus: index % 2 === 0 ? `${sportType} session` : 'Recovery day',
      durationMinutes: index % 2 === 0 ? 60 : 0,
      type: index % 2 === 0 ? 'training' : 'rest',
    }))

    return TrainingPlanSchema.parse({
      id: crypto.randomUUID(),
      weekStart,
      goal,
      sportType,
      frequency,
      competitionDate: preferences.competitionDate,
      generatedAt: new Date().toISOString(),
      entries: plan,
    })
  }

  const entries = fallbackTemplate.days.map((entry) => {
    const date = addDays(weekStart, entry.offset)
    const resolvedSportType = entry.type === 'training' ? sportType : 'rest'
    return {
      day: date,
      sportType: resolvedSportType,
      focus: entry.focus,
      durationMinutes: entry.durationMinutes,
      type: entry.type,
    }
  })

  return TrainingPlanSchema.parse({
    id: crypto.randomUUID(),
    weekStart,
    goal,
    sportType,
    frequency,
    competitionDate: preferences.competitionDate,
    generatedAt: new Date().toISOString(),
    entries,
  })
}
