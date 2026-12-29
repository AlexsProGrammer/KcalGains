import { summarizeHidden, type HiddenFood } from '@/services/foodFilterService'
import type { Dictionary } from '@/i18n/en'
import type { Locale } from '@/types'
import { pluralOf } from '@/utils/format'

/** For example "3 foods hidden: Gluten (2), diet (1)". */
export function hiddenSummary(t: Dictionary, locale: Locale, hidden: HiddenFood[]): string {
  const reasons = summarizeHidden(hidden)
    .map(({ key, count }) => {
      const label = key === 'diet' ? t.food.reasonDiet : key === 'unknown' ? t.food.reasonUnknown : t.allergen[key]
      return `${label} (${count})`
    })
    .join(', ')

  return pluralOf(locale, hidden.length, t.food.hiddenSummary).replace('{reasons}', reasons)
}
