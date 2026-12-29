import { CloudDownload, ScanLine, Search, Wifi, WifiOff, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useT } from '@/i18n'

type FoodSearchInputProps = {
  query: string
  onQueryChange: (query: string) => void
  onRemoteSearch: () => void
  onScan: () => void
  isRemoteSearching: boolean
}

export function FoodSearchInput({ query, onQueryChange, onRemoteSearch, onScan, isRemoteSearching }: FoodSearchInputProps) {
  const { t } = useT()
  const isOnline = typeof navigator === 'undefined' || navigator.onLine

  return (
    <div>
      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-low" aria-hidden="true" />
          <input
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder={t.food.searchPlaceholder}
            aria-label={t.food.searchLabel}
            className="min-h-11 w-full rounded-md border border-line bg-surface-0/70 pl-10 pr-10 text-sm text-ink-hi outline-none placeholder:text-ink-low focus:border-accent focus:ring-2 focus:ring-accent/20"
          />
          {query ? <button type="button" onClick={() => onQueryChange('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-low hover:text-ink-hi" aria-label={t.food.clearSearch}><X className="h-4 w-4" aria-hidden="true" /></button> : null}
        </div>
        <span className="hidden items-center gap-1 text-xs text-ink-low sm:flex" title={isOnline ? t.common.online : t.common.offlineShort}>
          {isOnline ? <Wifi className="h-4 w-4 text-accent-text" aria-hidden="true" /> : <WifiOff className="h-4 w-4 text-warning" aria-hidden="true" />}
        </span>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button type="button" size="sm" variant="secondary" onClick={onRemoteSearch} disabled={!query.trim() || isRemoteSearching}>
          <CloudDownload className="mr-2 h-4 w-4" aria-hidden="true" />
          {isRemoteSearching ? t.common.searching : t.food.openFoodFacts}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onScan}>
          <ScanLine className="mr-2 h-4 w-4" aria-hidden="true" />
          {t.food.scanBarcode}
        </Button>
      </div>
    </div>
  )
}
