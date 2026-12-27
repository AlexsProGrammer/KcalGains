import * as ToastPrimitive from '@radix-ui/react-toast'
import { useSyncExternalStore } from 'react'
import { toastStore } from '@/components/ui/toastStore'
import { useT } from '@/i18n'

/** Place inside the floating area: the list is positioned by its parent. */
export function Toaster({ className }: { className?: string }) {
  const { t } = useT()
  const toasts = useSyncExternalStore(toastStore.subscribe, toastStore.get, toastStore.get)

  return (
    <ToastPrimitive.Provider label={t.common.notification}>
      {toasts.map((toast) => (
        <ToastPrimitive.Root
          key={toast.id}
          duration={toast.duration}
          onOpenChange={(open) => { if (!open) toastStore.dismiss(toast.id) }}
          className="flex w-full items-center gap-3 rounded-lg border border-line-strong bg-surface-2 px-4 py-2 text-sm text-ink-hi shadow-elevation-3"
        >
          <ToastPrimitive.Description className="min-w-0 flex-1 break-words py-1">{toast.message}</ToastPrimitive.Description>
          {toast.onUndo ? (
            <ToastPrimitive.Action altText={t.common.undo} onClick={toast.onUndo} className="min-h-[36px] shrink-0 rounded-md px-3 font-semibold text-accent-text hover:bg-surface-3">
              {t.common.undo}
            </ToastPrimitive.Action>
          ) : null}
        </ToastPrimitive.Root>
      ))}
      <ToastPrimitive.Viewport className={className} />
    </ToastPrimitive.Provider>
  )
}
