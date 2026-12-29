import { createContext, useContext, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

export const FloatingContext = createContext<HTMLElement | null>(null)

/** Moves its children into the floating area, where they stack instead of overlapping. */
export function Floating({ children }: { children: ReactNode }) {
  const area = useContext(FloatingContext)
  return area ? createPortal(children, area) : <>{children}</>
}
