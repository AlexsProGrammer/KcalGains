import type { Dictionary } from '@/i18n/en'
import type { Cost } from '@/services/mealCost'
import type { Locale } from '@/types'
import { createFormatters, pluralOf } from '@/utils/format'

export function costText(t: Dictionary, locale: Locale, { cost, unpriced }: Cost): string {
  const price = createFormatters(locale).price(cost)
  return unpriced === 0 ? price : pluralOf(locale, unpriced, t.planner.unpriced).replace('{cost}', price)
}
