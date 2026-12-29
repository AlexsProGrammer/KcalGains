import type { Locale } from '@/types'
import { parseDateKey } from '@/utils/dates'

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/

/** Number and date formats of the app. Stored values stay exact; only the display is rounded. */
export function createFormatters(locale: Locale) {
  const numberWith = (options: Intl.NumberFormatOptions) => {
    const formatter = new Intl.NumberFormat(locale, options)
    // A value that rounds to zero has no minus sign.
    return (value: number) => formatter.format(value).replace(/^-(?=[^1-9]*$)/, '')
  }

  const oneDecimal = numberWith({ maximumFractionDigits: 1 })

  return {
    /** kcal and other whole numbers. */
    energy: numberWith({ maximumFractionDigits: 0 }),
    /** Macros and other values with at most one decimal. */
    macro: oneDecimal,
    bodyWeight: numberWith({ minimumFractionDigits: 1, maximumFractionDigits: 1 }),
    /** Training weight and volume. */
    liftWeight: numberWith({ maximumFractionDigits: 2 }),
    /** A change: "+2.5", "-2.5" or "0". */
    signed: numberWith({ maximumFractionDigits: 2, signDisplay: 'exceptZero' }),
    price: (value: number, currency = 'EUR') => numberWith({ style: 'currency', currency })(value),
    /** The text of an input field: the exact value, without grouping. */
    input: (value: number | undefined) =>
      value === undefined || !Number.isFinite(value) ? '' : numberWith({ useGrouping: false, maximumFractionDigits: 6 })(value),
    date: (value: Date | string, options?: Intl.DateTimeFormatOptions) =>
      new Intl.DateTimeFormat(locale, options).format(
        typeof value !== 'string' ? value : DATE_KEY.test(value) ? parseDateKey(value) : new Date(value),
      ),
  }
}

export type Formatters = ReturnType<typeof createFormatters>

/** Accepts a comma or a point as decimal separator. Anything else, also an empty text, is `NaN`. */
export function parseDecimal(text: string): number {
  const normalized = text.trim().replace(',', '.')
  return /^-?(\d+\.?\d*|\.\d+)$/.test(normalized) ? Number(normalized) : Number.NaN
}

export type PluralForms = { readonly one: string; readonly other: string }

/** The form for `count`, with `{count}` filled in. */
export function pluralOf(locale: Locale, count: number, forms: PluralForms): string {
  const form = new Intl.PluralRules(locale).select(count) === 'one' ? forms.one : forms.other
  return form.replace('{count}', new Intl.NumberFormat(locale).format(count))
}
