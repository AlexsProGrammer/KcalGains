import { useLiveQuery } from 'dexie-react-hooks'
import { Check, CloudDownload, Plus, ScanLine, Search, Star } from 'lucide-react'
import { useId, useState, type KeyboardEvent, type ReactNode } from 'react'
import { BarcodeScannerModal } from '@/components/food/BarcodeScannerModal'
import { CustomFoodForm } from '@/components/food/CustomFoodForm'
import { hiddenSummary } from '@/components/food/hiddenSummary'
import { announceSaveFailed } from '@/components/log/announceLogged'
import { Button } from '@/components/ui/button'
import { TextInput } from '@/components/ui/field'
import { db } from '@/db'
import { recentFoodIds, useFoodSearch } from '@/hooks/useFoodSearch'
import { useT } from '@/i18n'
import { readFavoriteMeals, type FavoriteMeal } from '@/services/favoritesService'
import type { FilterMode } from '@/services/foodFilterService'
import { ensureStoredFood } from '@/services/openFoodFactsService'
import type { Food } from '@/types'
import { foodName } from '@/utils/foodName'

const LIMIT = 40

type Option = { key: string; section: string; label: string; detail: string; icon: ReactNode; pick: () => void; disabled?: boolean }

type FoodPickerProps = {
  /** The food is in the library by the time it is handed over. */
  onSelect: (food: Food) => void
  /** Shows the favorite meals as well. */
  onSelectFavorite?: (favorite: FavoriteMeal) => void
  /** `suggest` also leaves out foods with unknown allergens, and cannot be overruled. */
  filterMode?: FilterMode
  selectedIds?: string[]
  /** No further food can be selected; selected ones can still be taken out. */
  full?: boolean
}

export function FoodPicker({ onSelect, onSelectFavorite, filterMode = 'search', selectedIds, full = false }: FoodPickerProps) {
  const { t, locale, format } = useT()
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(-1)
  const [scanning, setScanning] = useState(false)
  const [creating, setCreating] = useState(false)
  const [favorites] = useState(readFavoriteMeals)
  const search = useFoodSearch(query, 150, filterMode)
  const recent = useLiveQuery(() => recentFoodIds(), [], [] as string[])
  const listId = useId()
  const hasQuery = query.trim() !== ''
  const selected = new Set(selectedIds)

  async function choose(food: Food) {
    try {
      onSelect(await ensureStoredFood(food))
      setQuery('')
      setActiveIndex(-1)
    } catch (error) {
      announceSaveFailed(error)
    }
  }

  const foodOption = (food: Food, section: string): Option => ({
    key: `${section}-${food.id}`,
    section,
    label: foodName(food, locale),
    detail: `${format.energy(food.calories)} ${t.common.kcal} / 100 g`,
    icon: selected.has(food.id) ? <Check className="h-4 w-4 text-accent-text" aria-hidden="true" /> : <Plus className="h-4 w-4" aria-hidden="true" />,
    pick: () => void choose(food),
    disabled: full && !selected.has(food.id),
  })

  const recentSet = new Set(recent)
  const recentFoods = hasQuery ? [] : search.foods.filter((food) => recentSet.has(food.id))
  const otherFoods = hasQuery ? search.foods : search.foods.filter((food) => !recentSet.has(food.id))

  const options: Option[] = [
    ...recentFoods.map((food) => foodOption(food, t.log.recent)),
    ...(!hasQuery && onSelectFavorite
      ? favorites.map((favorite) => ({
          key: `favorite-${favorite.id}`,
          section: t.log.favorites,
          label: favorite.label,
          detail: `${format.energy(favorite.totalCalories)} ${t.common.kcal}`,
          icon: <Star className="h-4 w-4" aria-hidden="true" />,
          pick: () => onSelectFavorite(favorite),
        }))
      : []),
    ...otherFoods.slice(0, LIMIT).map((food) => foodOption(food, hasQuery ? t.log.results : t.log.allFoods)),
    ...search.remoteResults.map((food) => foodOption(food, t.log.online)),
  ]

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const step = event.key === 'ArrowDown' ? 1 : -1
      const next = Math.max(0, Math.min(options.length - 1, activeIndex + step))
      setActiveIndex(next)
      document.getElementById(`${listId}-${next}`)?.scrollIntoView?.({ block: 'nearest' })
    } else if (event.key === 'Enter') {
      event.preventDefault()
      const option = options[activeIndex] ?? (hasQuery ? options[0] : undefined)
      if (option && !option.disabled) option.pick()
    }
  }

  const remoteMessage = {
    found: null,
    not_found: t.food.remoteNotFound,
    offline: t.food.remoteOffline,
    error: t.food.remoteError,
  }[search.remoteStatus ?? 'found']

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-low" aria-hidden="true" />
        <TextInput
          className="pl-10"
          value={query}
          placeholder={t.log.search}
          aria-label={t.log.search}
          role="combobox"
          aria-expanded="true"
          aria-controls={listId}
          aria-activedescendant={activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined}
          onChange={(event) => { setQuery(event.target.value); setActiveIndex(-1) }}
          onKeyDown={handleKeyDown}
        />
      </div>

      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" variant="secondary" onClick={() => setScanning(true)}>
          <ScanLine className="h-4 w-4" aria-hidden="true" />
          {t.log.scan}
        </Button>
        <Button type="button" size="sm" variant="secondary" disabled={!hasQuery || search.isRemoteSearching} onClick={() => void search.searchRemote()}>
          <CloudDownload className="h-4 w-4" aria-hidden="true" />
          {search.isRemoteSearching ? t.common.searching : t.log.searchOnline}
        </Button>
        <Button type="button" size="sm" variant="secondary" aria-expanded={creating} onClick={() => setCreating((current) => !current)}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          {t.log.newFood}
        </Button>
      </div>

      {creating ? <CustomFoodForm onSaved={(food) => { setCreating(false); void choose(food) }} onCancel={() => setCreating(false)} /> : null}
      {remoteMessage ? <p role="status" className="text-xs text-warning">{remoteMessage}</p> : null}
      {search.hidden.length > 0 ? (
        <p className="text-xs text-ink-low">
          {hiddenSummary(t, locale, search.hidden)}{' '}
          {filterMode === 'search' ? (
            <button type="button" className="font-semibold text-accent-text underline underline-offset-4" onClick={() => search.setShowHidden(!search.showHidden)}>
              {search.showHidden ? t.food.hideAgain : t.food.showAnyway}
            </button>
          ) : null}
        </p>
      ) : null}

      <div id={listId} role="listbox" aria-label={t.log.search} className="max-h-64 overflow-y-auto rounded-md border border-line">
        {options.map((option, index) => (
          <div key={option.key} role="presentation">
            {option.section !== options[index - 1]?.section ? (
              <p className="bg-surface-2 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-low">{option.section}</p>
            ) : null}
            <button
              id={`${listId}-${index}`}
              type="button"
              role="option"
              aria-selected={index === activeIndex}
              disabled={option.disabled}
              onClick={option.pick}
              className={`flex min-h-[44px] w-full items-center gap-3 border-t border-line px-3 text-left text-sm text-ink-hi disabled:opacity-40 ${index === activeIndex ? 'bg-accent/12' : 'hover:bg-surface-2'}`}
            >
              {option.icon}
              <span className="min-w-0 flex-1 truncate">{option.label}</span>
              <span className="shrink-0 text-xs text-ink-low">{option.detail}</span>
            </button>
          </div>
        ))}
        {options.length === 0 ? <p className="px-3 py-3 text-sm text-ink-low">{search.isSearching ? t.common.searchingLocal : t.log.noResults}</p> : null}
      </div>

      <BarcodeScannerModal open={scanning} onClose={() => setScanning(false)} onFoodResolved={(food) => { setScanning(false); void choose(food) }} />
    </div>
  )
}
