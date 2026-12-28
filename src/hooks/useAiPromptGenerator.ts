import { useEffect, useState } from 'react'
import { useDaySummary } from '@/hooks/useDaySummary'
import { copyToClipboard } from '@/services/clipboardService'
import { generateBackupImportPrompt, generatePrompt, type PromptMode } from '@/services/promptSynthesizerService'
import type { PromptContext } from '@/types'

const defaultContext: PromptContext = {
  remainingMacros: { calories: 500, protein: 40, carbs: 50, fat: 15 },
  mealType: 'flexible',
  pantryFoods: [],
  dietaryPreferences: [],
  maxIngredients: 4,
}

export function useAiPromptGenerator(initialContext: Partial<PromptContext> = {}) {
  const [context, setContext] = useState<PromptContext>({ ...defaultContext, ...initialContext, remainingMacros: { ...defaultContext.remainingMacros, ...initialContext.remainingMacros } })
  const [prompt, setPrompt] = useState(() => generatePrompt(context))
  const [mode, setModeState] = useState<PromptMode>('meal')
  const [sourceText, setSourceTextState] = useState('')
  const [isCopying, setIsCopying] = useState(false)
  const [copyError, setCopyError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const summary = useDaySummary()
  // A prompt cannot ask for a negative amount.
  const remaining = summary.status === 'ready'
    ? [summary.remaining.calories, summary.remaining.protein, summary.remaining.carbs, summary.remaining.fat].map((value) => Math.max(0, Math.round(value))).join()
    : ''

  useEffect(() => {
    if (!remaining) return
    const [calories, protein, carbs, fat] = remaining.split(',').map(Number)
    setContext((current) => ({ ...current, remainingMacros: { calories, protein, carbs, fat } }))
  }, [remaining])

  useEffect(() => {
    if (mode === 'meal') setPrompt(generatePrompt(context))
  }, [context, mode])

  function setMode(next: PromptMode) {
    setModeState(next)
    setCopied(false)
    setPrompt(next === 'meal' ? generatePrompt(context) : generateBackupImportPrompt(sourceText))
  }

  function setSourceText(text: string) {
    setSourceTextState(text)
    setCopied(false)
    if (mode === 'import') setPrompt(generateBackupImportPrompt(text))
  }

  function updateContext(updates: Partial<PromptContext>) {
    setContext((current) => {
      const next = { ...current, ...updates, remainingMacros: { ...current.remainingMacros, ...updates.remainingMacros } }
      if (mode === 'meal') setPrompt(generatePrompt(next))
      setCopied(false)
      return next
    })
  }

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

  return { context, copyError, copyPrompt, copied, isCopying, mode, prompt, setContext: updateContext, setMode, setSourceText, sourceText }
}
