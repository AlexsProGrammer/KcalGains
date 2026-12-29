import { describe, expect, it } from 'vitest'
import { createFormatters, parseDecimal, pluralOf } from '@/utils/format'

const en = createFormatters('en')
const de = createFormatters('de')
/** Intl separates the currency sign with a non-breaking space. */
const plain = (text: string) => text.replace(/\s/g, ' ')

describe('number formats', () => {
  it.each([
    ['energy', 2684.4, '2,684', '2.684'],
    ['macro', 66.666, '66.7', '66,7'],
    ['macro', 66, '66', '66'],
    ['bodyWeight', 80.46, '80.5', '80,5'],
    ['bodyWeight', 80, '80.0', '80,0'],
    ['liftWeight', 82.25, '82.25', '82,25'],
    ['liftWeight', 100, '100', '100'],
  ] as const)('%s of %s', (kind, value, english, german) => {
    expect(en[kind](value)).toBe(english)
    expect(de[kind](value)).toBe(german)
  })

  it('formats prices with two decimals', () => {
    expect(en.price(1.27)).toBe('€1.27')
    expect(plain(de.price(1.27))).toBe('1,27 €')
    expect(plain(de.price(2, 'USD'))).toBe('2,00 $')
  })

  it('handles 0, negative and very small values', () => {
    expect(en.energy(0)).toBe('0')
    expect(de.macro(-12.34)).toBe('-12,3')
    expect(en.energy(-0.2)).toBe('0')
    expect(en.macro(0.001)).toBe('0')
    expect(en.signed(0.004)).toBe('0')
    expect(de.signed(2.5)).toBe('+2,5')
    expect(de.signed(-2.5)).toBe('-2,5')
  })

  it('writes input values without grouping and without rounding them away', () => {
    expect(de.input(1234.5678)).toBe('1234,5678')
    expect(en.input(80.5)).toBe('80.5')
    expect(en.input(Number.NaN)).toBe('')
    expect(en.input(undefined)).toBe('')
  })

  it('reads date keys as local days', () => {
    expect(en.date('2026-12-01', { day: 'numeric', month: 'short' })).toBe('Dec 1')
    expect(de.date('2026-12-01')).toBe('1.12.2026')
  })
})

describe('parseDecimal', () => {
  it.each([['80,5', 80.5], ['80.5', 80.5], [' 7 ', 7], ['-3,25', -3.25], [',5', 0.5], ['80,', 80]])('reads %s', (text, value) => {
    expect(parseDecimal(text)).toBe(value)
  })

  it.each(['', '  ', 'abc', '1,2,3', '-', '1e3'])('rejects "%s"', (text) => {
    expect(parseDecimal(text)).toBeNaN()
  })
})

it('picks the plural form', () => {
  const forms = { one: '{count} set', other: '{count} sets' }
  expect(pluralOf('en', 1, forms)).toBe('1 set')
  expect(pluralOf('de', 0, forms)).toBe('0 sets')
  expect(pluralOf('de', 1200, forms)).toBe('1.200 sets')
})
