import { useState } from 'react'
import { BarcodeScannerModal } from '@/components/food/BarcodeScannerModal'
import { CustomFoodForm } from '@/components/food/CustomFoodForm'
import { FoodDetailModal } from '@/components/food/FoodDetailModal'
import { FoodSearchInput } from '@/components/food/FoodSearchInput'
import { FoodSearchResults } from '@/components/food/FoodSearchResults'
import { useLogActions } from '@/components/log/LogActions'
import { Alert } from '@/components/ui/alert'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { db } from '@/db'
import { useFoodSearch } from '@/hooks/useFoodSearch'
import { useT } from '@/i18n'
import { summarizeHidden } from '@/services/foodFilterService'
import type { Food } from '@/types'
import { foodName } from '@/utils/foodName'
import { showToast } from '@/components/ui/toastStore'
import { deleteWithUndo } from '@/services/deleteWithUndo'

export function FoodManagement() {
  const { t, locale } = useT()
  const [query, setQuery] = useState('')
  const [selectedFood, setSelectedFood] = useState<Food | null>(null)
  const [isScannerOpen, setIsScannerOpen] = useState(false)
  const [isCreating, setIsCreating] = useState(false)
  const search = useFoodSearch(query)
  const { logFood } = useLogActions()

  const notify = (template: string, food: Food) => showToast(template.replace('{name}', foodName(food, locale)))

  const reasons = summarizeHidden(search.hidden)
    .map(({ key, count }) => {
      const label = key === 'diet' ? t.food.reasonDiet : key === 'unknown' ? t.food.reasonUnknown : t.allergen[key]
      return `${label} (${count})`
    })
    .join(', ')

  const remoteMessage = {
    found: null,
    not_found: t.food.remoteNotFound,
    offline: t.food.remoteOffline,
    error: t.food.remoteError,
  }[search.remoteStatus ?? 'found']

  async function cacheRemoteFood(food: Food) {
    await search.cacheRemoteFood(food)
    notify(t.food.saved, food)
  }

  async function handleDeleteFood(food: Food) {
    setSelectedFood(null)
    await deleteWithUndo(db.foods, food, foodName(food, locale))
  }

  return (
    <>
      <Card>
        <CardHeader title={t.food.library} />
        <CardContent>
          <FoodSearchInput
            query={query}
            onQueryChange={setQuery}
            onRemoteSearch={() => void search.searchRemote()}
            onScan={() => setIsScannerOpen(true)}
            isRemoteSearching={search.isRemoteSearching}
          />
          {search.hidden.length > 0 ? (
            <p className="mt-3 text-xs text-slate-500">
              {t.food.hiddenSummary.replace('{count}', String(search.hidden.length)).replace('{reasons}', reasons)}{' '}
              <button type="button" className="font-semibold text-accent-text underline underline-offset-4" onClick={() => search.setShowHidden(!search.showHidden)}>
                {search.showHidden ? t.food.hideAgain : t.food.showAnyway}
              </button>
            </p>
          ) : null}
          <div className="mt-4 max-h-[28rem] overflow-y-auto">
            {search.isSearching ? <p className="py-4 text-sm text-slate-500">{t.common.searchingLocal}</p> : <FoodSearchResults foods={search.foods} emptyMessage={t.food.noResults} onSelect={setSelectedFood} onDelete={handleDeleteFood} onLog={logFood} />}
          </div>
          {remoteMessage ? <Alert className="mt-4" variant="warning">{remoteMessage}</Alert> : null}
          {search.remoteResults.length > 0 ? <div className="mt-4"><p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">{t.food.resultsTitle}</p><FoodSearchResults foods={search.remoteResults} onSelect={setSelectedFood} onCache={(food) => void cacheRemoteFood(food)} onLog={logFood} /></div> : null}
          <div className="mt-5 border-t border-slate-800 pt-4">
            {!isCreating ? <button type="button" className="text-sm font-semibold text-accent-text hover:text-accent" onClick={() => setIsCreating(true)}>+ {t.common.addCustomFood}</button> : <CustomFoodForm onSaved={(food) => { setIsCreating(false); setSelectedFood(food); notify(t.food.saved, food) }} onCancel={() => setIsCreating(false)} />}
          </div>
        </CardContent>
      </Card>
      <FoodDetailModal key={selectedFood?.id ?? 'none'} food={selectedFood} onClose={() => setSelectedFood(null)} onSaved={(food) => { setSelectedFood(food); notify(t.food.updated, food) }} onDelete={(food) => { void handleDeleteFood(food) }} onLog={(food) => { setSelectedFood(null); logFood(food) }} />
      <BarcodeScannerModal open={isScannerOpen} onClose={() => setIsScannerOpen(false)} onFoodResolved={(food) => { setIsScannerOpen(false); setSelectedFood(food) }} />
    </>
  )
}
