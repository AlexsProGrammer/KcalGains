import type { en } from '@/i18n/en'
import type { de } from '@/i18n/de'
import type { Cost } from '@/services/mealCost'

export function costText(t: typeof en | typeof de, { cost, unpriced }: Cost): string {
  const template = unpriced === 0 ? '€{cost}' : unpriced === 1 ? t.planner.unpricedOne : t.planner.unpricedMany
  return template.replace('{cost}', cost.toFixed(2)).replace('{count}', String(unpriced))
}
