import { showToast } from '@/components/ui/toastStore'
import { getDictionary, getLocale } from '@/i18n'
import { pluralOf } from '@/utils/format'
import { removeLogged, logItems, type Logged, type MealType } from '@/services/mealService'
import { UNDO_DURATION_MS } from '@/services/deleteWithUndo'
import type { MealItem } from '@/types'
import { parseDateKey, toDateKey } from '@/utils/dates'

export function formatDay(dateKey: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long' }).format(parseDateKey(dateKey))
}

/** "Added to Lunch – Undo". Names the day when it is not today. */
export function announceLogged(logged: Logged | Logged[]): void {
  const list = [logged].flat()
  if (list.length === 0) return

  const locale = getLocale()
  const t = getDictionary(locale)
  const { date, mealType } = list[0].meal
  const onToday = date === toDateKey()
  const template =
    list.length === 1
      ? (onToday ? t.log.added : t.log.addedOnDay)
      : pluralOf(locale, list.length, onToday ? t.log.addedMeals : t.log.addedMealsOnDay)
  const message = template
    .replace('{meal}', t.common.mealTypes[mealType])
    .replace('{day}', formatDay(date, locale))

  showToast(message, {
    duration: UNDO_DURATION_MS,
    onUndo: () => void (async () => { for (const entry of list) await removeLogged(entry) })(),
  })
}

export function announceSaveFailed(error: unknown): void {
  console.error('Failed to log.', error)
  showToast(getDictionary(getLocale()).log.saveFailed)
}

/** Says what happened either way; `undefined` when nothing was saved. */
export async function logWithToast(date: string, mealType: MealType, items: MealItem[]): Promise<Logged | undefined> {
  try {
    const logged = await logItems(date, mealType, items)
    announceLogged(logged)
    return logged
  } catch (error) {
    announceSaveFailed(error)
    return undefined
  }
}
