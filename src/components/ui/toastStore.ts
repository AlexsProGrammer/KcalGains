export type ToastItem = {
  id: number
  message: string
  onUndo?: () => void
  duration: number
}

let toasts: ToastItem[] = []
let nextId = 0
const listeners = new Set<() => void>()

function publish(next: ToastItem[]) {
  toasts = next
  listeners.forEach((listener) => listener())
}

export const toastStore = {
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => { listeners.delete(listener) }
  },
  get: () => toasts,
  dismiss: (id: number) => publish(toasts.filter((toast) => toast.id !== id)),
  clear: () => publish([]),
}

export function showToast(message: string, options: { onUndo?: () => void; duration?: number } = {}): void {
  nextId += 1
  // Three at most, so that they never cover the page.
  publish([...toasts.slice(-2), { id: nextId, message, duration: 4000, ...options }])
}
