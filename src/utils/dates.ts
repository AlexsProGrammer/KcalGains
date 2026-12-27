/**
 * A calendar day is always a local `YYYY-MM-DD` string ("date key").
 * Never parse a key with `new Date(key)`: that means UTC midnight.
 */
export function toDateKey(date = new Date()): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(key: string, days: number): string {
  const date = parseDateKey(key)
  date.setDate(date.getDate() + days) // safe across clock changes
  return toDateKey(date)
}

/** The Monday of the week that contains `key`. */
export function getWeekStart(key: string): string {
  return addDays(key, -((parseDateKey(key).getDay() + 6) % 7))
}
