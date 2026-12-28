/** Chart colours come from the design tokens in `index.css`, one per macro everywhere. */
export const MACRO_COLORS = {
  protein: 'rgb(var(--macro-protein))',
  carbs: 'rgb(var(--macro-carbs))',
  fat: 'rgb(var(--macro-fat))',
} as const

export type MacroKey = keyof typeof MACRO_COLORS

const KCAL_PER_GRAM: Record<MacroKey, number> = { protein: 4, carbs: 4, fat: 9 }

/** Pie slices in kcal. The colour belongs to the macro, so a macro with 0 does not shift the others. */
export function macroSlices(grams: Record<MacroKey, number>) {
  return (Object.keys(MACRO_COLORS) as MacroKey[])
    .map((key) => ({ key, value: Math.round((grams[key] || 0) * KCAL_PER_GRAM[key]), color: MACRO_COLORS[key] }))
    .filter((slice) => slice.value > 0)
}

export const AXIS_COLOR = 'rgb(var(--ink-low))'
export const GRID_COLOR = 'rgb(var(--line))'
export const TOOLTIP_STYLE = { backgroundColor: 'rgb(var(--surface-2))', border: '1px solid rgb(var(--line))' }
