import { summarizeHidden, type HiddenFood } from '@/services/foodFilterService'
import type { en } from '@/i18n/en'

type Texts = Pick<typeof en, 'allergen' | 'food'>

/** For example "3 foods hidden: Gluten (2), diet (1)". */
export function hiddenSummary(t: Texts, hidden: HiddenFood[]): string {
  const reasons = summarizeHidden(hidden)
    .map(({ key, count }) => {
      const label = key === 'diet' ? t.food.reasonDiet : key === 'unknown' ? t.food.reasonUnknown : t.allergen[key]
      return `${label} (${count})`
    })
    .join(', ')

  return t.food.hiddenSummary.replace('{count}', String(hidden.length)).replace('{reasons}', reasons)
}
