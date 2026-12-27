import type { Food, Locale } from '@/types'

/** Built-in foods have German names plus `nameEn`; everything else has one name. */
export function foodName(food: Pick<Food, 'name' | 'nameEn'>, locale: Locale): string {
  return locale === 'en' && food.nameEn ? food.nameEn : food.name
}
