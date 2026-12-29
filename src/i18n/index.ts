import { useEffect, useMemo, useSyncExternalStore } from 'react'
import { getDictionary, loadDictionary, subscribeToDictionaries } from '@/i18n/dictionaries'
import type { Dictionary } from '@/i18n/en'
import { LocaleSchema } from '@/schemas/settings.schema'
import { useSettings } from '@/hooks/useSettings'
import type { Locale } from '@/types'
import { createFormatters, pluralOf, type PluralForms } from '@/utils/format'

export { getDictionary, loadDictionary }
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
  const dictionary = useSyncExternalStore(subscribeToDictionaries, () => getDictionary(locale), () => getDictionary(locale))
  useEffect(() => {
    void loadDictionary(locale).catch((error: unknown) => console.error('Failed to load the language.', error))
  }, [locale])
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
