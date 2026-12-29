import { describe, expect, it } from 'vitest'
import { addDays, getWeekStart, parseDateKey, toDateKey } from '@/utils/dates'

describe('dates', () => {
  it('runs in Europe/Berlin, so UTC mistakes cannot pass by accident', () => {
    expect(new Date(2026, 6, 1).getTimezoneOffset()).toBe(-120)
  })

  it.each([
    [new Date(2026, 0, 15, 0, 30), '2026-01-15'],
    [new Date(2026, 0, 15, 23, 30), '2026-01-15'],
    [new Date(2026, 6, 15, 0, 30), '2026-07-15'],
    [new Date(2026, 6, 15, 23, 30), '2026-07-15'],
  ])('keys %s as the local day', (date, key) => {
    expect(toDateKey(date)).toBe(key)
  })

  it('parses a key as local midnight', () => {
    expect(parseDateKey('2026-07-15')).toEqual(new Date(2026, 6, 15))
  })

  it('adds days across clock changes and a year end', () => {
    expect(addDays('2027-03-27', 1)).toBe('2027-03-28')
    expect(addDays('2027-03-28', 1)).toBe('2027-03-29')
    expect(addDays('2027-10-30', 1)).toBe('2027-10-31')
    expect(addDays('2027-10-31', 1)).toBe('2027-11-01')
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31')
  })

  it('finds the Monday of a week', () => {
    expect(getWeekStart('2026-12-21')).toBe('2026-12-21')
    expect(getWeekStart('2026-12-27')).toBe('2026-12-21')
  })
})
