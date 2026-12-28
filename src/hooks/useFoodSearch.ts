import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useMemo, useState } from 'react'
import { db } from '@/db'
import { useProfile } from '@/hooks/useProfile'
import { useT } from '@/i18n'
import { filterFoodsByProfile, type FilterMode } from '@/services/foodFilterService'
import { cacheFoodFromOpenFoodFacts, fetchFromOpenFoodFacts, fetchProductByBarcode, type LookupStatus } from '@/services/openFoodFactsService'
import { initializeSearchIndex, searchFoods, type FoodSearchResult } from '@/services/searchIndexService'
import type { Food, Locale } from '@/types'
import { foodName } from '@/utils/foodName'

const RECENT_LIMIT = 8

/** The foods logged last, newest first. */
export async function recentFoodIds(): Promise<string[]> {
  const meals = await db.meals.orderBy('date').reverse().limit(30).toArray()
  const ids = new Set<string>()

  for (const meal of meals) {
    for (const item of meal.items) {
      if (item.kind !== 'quick' && ids.size < RECENT_LIMIT) ids.add(item.foodId)
    }
  }

  return [...ids]
}

/** What an empty search field shows: the recently logged foods, then all others A–Z. */
export async function listFoodsForBrowsing(locale: Locale): Promise<Food[]> {
  const [foods, ids] = await Promise.all([db.foods.toArray(), recentFoodIds()])
  const byId = new Map(foods.map((food) => [food.id, food]))
  const recent = new Set(ids.flatMap((id) => byId.get(id) ?? []))

  const rest = foods.filter((food) => !recent.has(food))
  rest.sort((left, right) => foodName(left, locale).localeCompare(foodName(right, locale), locale))
  return [...recent, ...rest]
}

/** Keeps the ranking of the search results, which a `where in` query would lose. */
export async function getFoodsInOrder(ids: string[]): Promise<Food[]> {
  return (await db.foods.bulkGet(ids)).filter((food): food is Food => food !== undefined)
}

export function useFoodSearch(query: string, debounceMs = 150, mode: FilterMode = 'search') {
  const { profile } = useProfile()
  const { locale } = useT()
  const [matches, setMatches] = useState<FoodSearchResult[]>([])
  const [isReady, setIsReady] = useState(false)
  const [isSearching, setIsSearching] = useState(false)
  const [isRemoteSearching, setIsRemoteSearching] = useState(false)
  const [remoteFoods, setRemoteFoods] = useState<Food[]>([])
  const [remoteStatus, setRemoteStatus] = useState<LookupStatus | null>(null)
  const [showHidden, setShowHidden] = useState(false)
  const hasQuery = query.trim() !== ''

  useEffect(() => {
    let isActive = true

    void initializeSearchIndex().then(() => {
      if (isActive) {
        setIsReady(true)
      }
    })

    return () => {
      isActive = false
    }
  }, [])

  useEffect(() => {
    setShowHidden(false)
    setRemoteFoods([])
    setRemoteStatus(null)

    if (!isReady || !hasQuery) {
      setMatches([])
      setIsSearching(false)
      return
    }

    setIsSearching(true)
    const timeout = window.setTimeout(() => {
      setMatches(searchFoods(query))
      setIsSearching(false)
    }, debounceMs)

    return () => window.clearTimeout(timeout)
  }, [debounceMs, hasQuery, isReady, query])

  const foods = useLiveQuery(
    () => (hasQuery ? getFoodsInOrder(matches.map((match) => match.id)) : listFoodsForBrowsing(locale)),
    [hasQuery, matches, locale],
    [],
  )

  const local = useMemo(() => filterFoodsByProfile(foods, profile, mode), [foods, profile, mode])
  const remote = useMemo(() => filterFoodsByProfile(remoteFoods, profile, mode), [remoteFoods, profile, mode])
  const visibleFoods = showHidden ? foods : local.filtered
  const visibleRemoteFoods = showHidden ? remoteFoods : remote.filtered
  const results = useMemo(() => {
    const visible = new Set(visibleFoods.map((food) => food.id))
    return matches.filter((match) => visible.has(match.id))
  }, [matches, visibleFoods])

  async function searchRemote(searchQuery = query): Promise<Food[]> {
    setIsRemoteSearching(true)
    setRemoteStatus(null)

    try {
      const normalizedQuery = searchQuery.trim()
      let response: { status: LookupStatus; foods: Food[] }

      if (/^\d{8,14}$/.test(normalizedQuery)) {
        const { status, food } = await fetchProductByBarcode(normalizedQuery)
        response = { status, foods: food ? [food] : [] }
      } else {
        response = await fetchFromOpenFoodFacts(normalizedQuery)
      }

      setRemoteFoods(response.foods)
      setRemoteStatus(response.status)
      return response.foods
    } finally {
      setIsRemoteSearching(false)
    }
  }

  async function cacheRemoteFood(food: Food): Promise<Food> {
    const cachedFood = await cacheFoodFromOpenFoodFacts(food)
    setRemoteFoods((current) => current.filter((result) => result.id !== food.id))
    // The new food is in the index now; search again so that it appears.
    if (hasQuery) setMatches(searchFoods(query))
    return cachedFood
  }

  return {
    cacheRemoteFood,
    foods: visibleFoods,
    hidden: [...local.hidden, ...remote.hidden],
    isReady,
    isRemoteSearching,
    isSearching,
    remoteResults: visibleRemoteFoods,
    remoteStatus,
    results,
    searchRemote,
    setShowHidden,
    showHidden,
  }
}
