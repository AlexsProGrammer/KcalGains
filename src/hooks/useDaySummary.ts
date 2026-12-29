import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import { useToday } from '@/hooks/useToday'
import { loadDayData, summarizeDay, type DaySummary } from '@/services/daySummaryService'
import { getWeightForDate } from '@/services/weightService'

/** Everything the targets are made of. `undefined` while loading. */
export function useDayData() {
  const today = useToday()
  return useLiveQuery(() => loadDayData(today), [today])
}

/** The one source for target, eaten and remaining of a day. */
export function useDaySummary(dateKey?: string): DaySummary {
  const data = useDayData()
  return useMemo(() => (data ? summarizeDay(data, dateKey ?? data.today) : { status: 'loading' }), [data, dateKey])
}

export function useCurrentWeight(): number | undefined {
  const data = useDayData()
  return data ? getWeightForDate(data.weights, data.profile, data.settings, data.today) : undefined
}
