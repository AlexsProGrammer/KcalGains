import { useMemo } from 'react'
import { de } from '@/i18n/de'
import { en, type Dictionary } from '@/i18n/en'
import { LocaleSchema } from '@/schemas/settings.schema'
import { useSettings } from '@/hooks/useSettings'
import type { Locale } from '@/types'
import { createFormatters, pluralOf, type PluralForms } from '@/utils/format'

export const dictionaries: Record<Locale, Dictionary> = { en, de }
export type { Dictionary }
export type TranslationKey = keyof Dictionary

export function getLocale(): Locale {
  const locale = typeof window !== 'undefined' ? window.document.documentElement.lang : 'en'
  return LocaleSchema.safeParse(locale).success ? (locale as Locale) : 'en'
}

type TranslateFn = {
  <K extends TranslationKey>(key: K): Dictionary[K]
} & Dictionary

export function useT() {
  const { settings } = useSettings()
  const locale = settings.locale
  const dictionary = dictionaries[locale] ?? dictionaries.en
  const format = useMemo(() => createFormatters(locale), [locale])

  const translate = Object.assign(
    ((key: TranslationKey) => dictionary[key]) as TranslateFn,
    dictionary,
  )

  return {
    t: translate,
    locale,
    format,
    plural: (count: number, forms: PluralForms) => pluralOf(locale, count, forms),
  }
}
