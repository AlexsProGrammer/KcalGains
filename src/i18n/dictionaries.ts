import { en, type Dictionary } from '@/i18n/en'
import type { Locale } from '@/types'

/** English is part of the first download and stands in until another language is there. */
const loaded: Partial<Record<Locale, Dictionary>> = { en }
const listeners = new Set<() => void>()
const loaders: Record<Exclude<Locale, 'en'>, () => Promise<Dictionary>> = {
  de: () => import('@/i18n/de').then((module) => module.de),
}

export const getDictionary = (locale: Locale): Dictionary => loaded[locale] ?? en

export function subscribeToDictionaries(listener: () => void): () => void {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export async function loadDictionary(locale: Locale): Promise<void> {
  if (locale === 'en' || loaded[locale]) return
  loaded[locale] = await loaders[locale]()
  listeners.forEach((listener) => listener())
}
