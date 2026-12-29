import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'
import { WeightQuickAddModal } from '@/components/analytics/WeightQuickAddModal'
import { useSelectedDay } from '@/components/app-shell/SelectedDay'
import { BarcodeScannerModal } from '@/components/food/BarcodeScannerModal'
import { LogFoodDialog } from '@/components/log/LogFoodDialog'
import type { MealType } from '@/services/mealService'
import type { Food } from '@/types'

type LogActions = {
  logFood: (food: Food) => void
  addFood: (mealType?: MealType) => void
  scan: () => void
  logWeight: () => void
}

const Context = createContext<LogActions>({ logFood: () => {}, addFood: () => {}, scan: () => {}, logWeight: () => {} })

export const useLogActions = () => useContext(Context)

/** The logging dialogs live in the shell, so that they open on every page. */
export function LogActionsProvider({ children }: { children: ReactNode }) {
  const { dateKey } = useSelectedDay()
  const [logging, setLogging] = useState<{ food?: Food; mealType?: MealType } | null>(null)
  const [scanning, setScanning] = useState(false)
  const [weighing, setWeighing] = useState(false)

  const actions = useMemo<LogActions>(
    () => ({
      logFood: (food) => setLogging({ food }),
      addFood: (mealType) => setLogging({ mealType }),
      scan: () => setScanning(true),
      logWeight: () => setWeighing(true),
    }),
    [],
  )

  return (
    <Context.Provider value={actions}>
      {children}
      {logging ? <LogFoodDialog {...logging} onClose={() => setLogging(null)} /> : null}
      <BarcodeScannerModal open={scanning} onClose={() => setScanning(false)} onFoodResolved={(food) => { setScanning(false); setLogging({ food }) }} />
      <WeightQuickAddModal open={weighing} onClose={() => setWeighing(false)} defaultDate={dateKey} />
    </Context.Provider>
  )
}
