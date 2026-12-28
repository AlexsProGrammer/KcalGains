import { useRef, useState } from 'react'
import { announceLogged } from '@/components/log/announceLogged'
import { db } from '@/db'
import { useT } from '@/i18n'
import { aiTotalsMismatch, parseAndValidateAiResponse, resolveAndLinkFoods, saveAiMeal, type LinkedAiFood } from '@/services/aiResponseParserService'
import type { MealType } from '@/services/mealService'
import type { AiMealItem, AiMealResponse } from '@/types'

function scaled(item: AiMealItem, grams: number): AiMealItem {
  const factor = grams > 0 ? grams / item.grams : 0
  return { ...item, grams, calories: item.calories * factor, protein: item.protein * factor, carbs: item.carbs * factor, fat: item.fat * factor }
}

export function useAiIngestion() {
  const { t, locale } = useT()
  const [rawText, setRawText] = useState('')
  const [parsedMeal, setParsedMeal] = useState<AiMealResponse | null>(null)
  const [linkedFoods, setLinkedFoods] = useState<LinkedAiFood[]>([])
  const [amounts, setAmounts] = useState<string[]>([])
  const [errors, setErrors] = useState<string[]>([])
  const [isProcessing, setIsProcessing] = useState(false)
  const [savedDate, setSavedDate] = useState<string | null>(null)
  // State alone is too late for a second tap.
  const committing = useRef(false)

  async function validate(text = rawText) {
    setRawText(text)
    setSavedDate(null)
    committing.current = false
    const result = parseAndValidateAiResponse(text, locale)
    if (!result.success) {
      setParsedMeal(null)
      setErrors(text.trim() ? result.errors : [])
      return
    }

    const links = await resolveAndLinkFoods(result.data, db)
    setParsedMeal(result.data)
    setLinkedFoods(links)
    setAmounts(result.data.items.map((item) => String(item.grams)))
    setErrors([])
  }

  /** The items with the amounts as edited; values always scale from the answer. */
  const items = parsedMeal?.items.map((item, index) => scaled(item, Number(amounts[index]) || 0)) ?? []
  const mismatch = parsedMeal ? aiTotalsMismatch(parsedMeal) : null

  function updateAmount(index: number, amount: string) {
    setErrors([])
    setAmounts((current) => current.map((entry, entryIndex) => (entryIndex === index ? amount : entry)))
  }

  async function commit(mealType: MealType, date: string) {
    if (!parsedMeal || committing.current) return
    const empty = items.filter((item) => !(item.grams > 0))
    if (empty.length > 0 || !date) {
      setErrors(date ? empty.map((item) => t.log.aiZeroGrams.replace('{name}', item.name)) : [t.log.dayError])
      return
    }

    committing.current = true
    setIsProcessing(true)
    try {
      announceLogged(await saveAiMeal(items, date, mealType))
      setSavedDate(date)
      setErrors([])
    } catch {
      committing.current = false
      setErrors([t.log.saveFailed])
    } finally {
      setIsProcessing(false)
    }
  }

  return { amounts, commit, errors, isProcessing, items, linkedFoods, mismatch, parsedMeal, rawText, savedDate, updateAmount, validate }
}
