import { DecimalTextInput } from '@/components/ui/decimal-input'
import { Database, Plus } from 'lucide-react'
import { useT } from '@/i18n'
import type { LinkedAiFood } from '@/services/aiResponseParserService'
import type { AiMealItem } from '@/types'

type Props = {
  items: AiMealItem[]
  links: LinkedAiFood[]
  amounts: string[]
  onChangeAmount: (index: number, amount: string) => void
}

export function IngestionPreviewTable({ items, links, amounts, onChangeAmount }: Props) {
  const { t, format } = useT()
  const total = items.reduce((sum, item) => ({ calories: sum.calories + item.calories, protein: sum.protein + item.protein, carbs: sum.carbs + item.carbs, fat: sum.fat + item.fat }), { calories: 0, protein: 0, carbs: 0, fat: 0 })

  return (
    <div>
      <ul className="divide-y divide-line rounded-md border border-line">
        {items.map((item, index) => (
          <li key={`${item.name}-${index}`} className="flex items-center gap-2 px-3 py-2">
            <span className="min-w-0 flex-1">
              <span className="block truncate text-ink-hi">{item.name}</span>
              <span className="num block text-xs text-ink-low">
                {format.energy(item.calories)} {t.common.kcal} · {t.common.protein} {format.macro(item.protein)} g
              </span>
              <span className="flex items-center gap-1 text-xs text-ink-low">
                {links[index]?.foodId ? <><Database className="h-3 w-3" aria-hidden="true" />{t.log.aiLinked}</> : <><Plus className="h-3 w-3" aria-hidden="true" />{t.log.aiNew}</>}
              </span>
            </span>
            <DecimalTextInput className="w-24 shrink-0" value={amounts[index] ?? ''} aria-label={t.log.amountFor.replace('{name}', item.name)} aria-invalid={!(item.grams > 0)} onText={(text) => onChangeAmount(index, text)} />
          </li>
        ))}
      </ul>
      <p className="num mt-3 text-xs text-ink-mid">
        {t.log.total}: {format.energy(total.calories)} {t.common.kcal} · {t.common.protein} {format.macro(total.protein)} g · {t.common.carbs} {format.macro(total.carbs)} g · {t.common.fat} {format.macro(total.fat)} g
      </p>
    </div>
  )
}
