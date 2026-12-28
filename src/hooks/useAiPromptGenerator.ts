import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { db } from '@/db'
import { useDayData } from '@/hooks/useDaySummary'
import { copyToClipboard } from '@/services/clipboardService'
import { summarizeDay } from '@/services/daySummaryService'
import { MIN_PLANNABLE_KCAL } from '@/services/mealPlannerService'
import { buildPromptContext, generateBackupImportPrompt, generatePrompt, type PromptMode } from '@/services/promptSynthesizerService'
import type { PromptContext } from '@/types'

export function useAiPromptGenerator() {
  const [settings, setSettings] = useState<Pick<PromptContext, 'mealType' | 'maxIngredients'>>({ mealType: 'flexible', maxIngredients: 4 })
  const [mode, setModeState] = useState<PromptMode>('meal')
  const [sourceText, setSourceText] = useState('')
  const [isCopying, setIsCopying] = useState(false)
  const [copyError, setCopyError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const data = useDayData()
  const foods = useLiveQuery(() => db.foods.toArray(), [], [])
  const summary = data ? summarizeDay(data, data.today) : undefined
  // Built on each render, so that it follows the data.
  const prompt = mode === 'import'
    ? generateBackupImportPrompt(sourceText)
    : data ? generatePrompt(buildPromptContext(data, foods, settings)) : ''
  const targetReached = summary?.status === 'ready' && summary.remaining.calories < MIN_PLANNABLE_KCAL

  useEffect(() => setCopied(false), [prompt])

  async function copyPrompt(): Promise<boolean> {
    setIsCopying(true)
    setCopyError(null)
    setCopied(false)
    const success = await copyToClipboard(prompt)
    if (success) setCopied(true)
    else setCopyError('The prompt could not be copied. Select and copy it manually.')
    setIsCopying(false)
    return success
  }

  return {
    context: settings,
    copyError,
    copyPrompt,
    copied,
    isCopying,
    mode,
    prompt,
    setContext: (updates: Partial<typeof settings>) => setSettings((current) => ({ ...current, ...updates })),
    setMode: setModeState,
    setSourceText,
    sourceText,
    targetReached,
  }
}
