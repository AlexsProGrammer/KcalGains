import { useEffect, useState } from 'react'
import { toDateKey } from '@/utils/dates'

/** Today's date key. Updates at local midnight and when the app becomes visible again. */
export function useToday(): string {
  const [today, setToday] = useState(() => toDateKey())

  useEffect(() => {
    let timer: number

    const refresh = () => {
      window.clearTimeout(timer)
      setToday(toDateKey())
      const now = new Date()
      const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
      timer = window.setTimeout(refresh, nextMidnight.getTime() - now.getTime())
    }

    refresh()
    document.addEventListener('visibilitychange', refresh)

    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])

  return today
}
