import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'
import { useToday } from '@/hooks/useToday'
import { toDateKey } from '@/utils/dates'

type SelectedDay = {
  dateKey: string
  today: string
  isToday: boolean
  /** A day after today is not selected. */
  setDateKey: (dateKey: string) => void
}

const Context = createContext<SelectedDay | null>(null)

/** The day that Today and Nutrition show and that every "log" action uses. */
export function SelectedDayProvider({ children }: { children: ReactNode }) {
  const today = useToday()
  // null follows today, also across midnight.
  const [picked, setPicked] = useState<string | null>(null)
  const dateKey = picked ?? today

  const value = useMemo(
    () => ({ dateKey, today, isToday: dateKey === today, setDateKey: (next: string) => setPicked(next >= today ? null : next) }),
    [dateKey, today],
  )

  return <Context.Provider value={value}>{children}</Context.Provider>
}

export function useSelectedDay(): SelectedDay {
  const value = useContext(Context)
  if (value) return value
  const today = toDateKey()
  return { dateKey: today, today, isToday: true, setDateKey: () => {} }
}
