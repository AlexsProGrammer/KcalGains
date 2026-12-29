import * as DialogPrimitive from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { useEffect, useRef, useSyncExternalStore, type ReactNode } from 'react'
import { clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { Button } from '@/components/ui/button'
import { useT } from '@/i18n'

let openDialogs = 0
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

function countDialog(delta: number) {
  openDialogs += delta
  listeners.forEach((listener) => listener())
}

/** True while any dialog is on screen, so that floating elements can get out of the way. */
export function useDialogOpen(): boolean {
  return useSyncExternalStore(subscribe, () => openDialogs > 0, () => false)
}

function DialogCounter() {
  useEffect(() => {
    countDialog(1)
    return () => countDialog(-1)
  }, [])
  return null
}

const sizes = { sm: 'sm:max-w-md', md: 'sm:max-w-lg', lg: 'sm:max-w-2xl', xl: 'sm:max-w-4xl' }

type DialogProps = {
  open: boolean
  onClose: () => void
  title: ReactNode
  eyebrow?: ReactNode
  /** Shown above the eyebrow, such as a step indicator. */
  header?: ReactNode
  /** Stays visible while the content scrolls. Wrap cancel buttons in `DialogClose`. */
  footer?: ReactNode
  size?: keyof typeof sizes
  /** Closing asks first. Leave false when the values survive closing. */
  dirty?: boolean
  /** False keeps a tap on the backdrop from closing. */
  closeOnOutsideClick?: boolean
  children?: ReactNode
}

export const DialogClose = DialogPrimitive.Close

export function Dialog({ open, onClose, title, eyebrow, header, footer, size = 'md', dirty = false, closeOnOutsideClick = true, children }: DialogProps) {
  const { t } = useT()
  const returnFocusTo = useRef<HTMLElement | null>(null)

  function handleOpenChange(next: boolean) {
    if (next || (dirty && !window.confirm(t.common.discardChanges))) return
    onClose()
  }

  return (
    <DialogPrimitive.Root open={open} onOpenChange={handleOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 flex items-end justify-center bg-surface-0/70 backdrop-blur-sm sm:items-center sm:p-4">
          <DialogPrimitive.Content
            aria-describedby={undefined}
            onInteractOutside={closeOnOutsideClick ? undefined : (event) => event.preventDefault()}
            // Without a Radix trigger the focus would be lost on close, so remember the opener here.
            onOpenAutoFocus={() => { returnFocusTo.current = document.activeElement as HTMLElement | null }}
            onCloseAutoFocus={(event) => {
              event.preventDefault()
              const target = returnFocusTo.current
              // Wait until floating buttons that hid for this dialog are visible again.
              window.setTimeout(() => {
                if (target?.isConnected && (openDialogs === 0 || target.closest('[role="dialog"]'))) target.focus()
              })
            }}
            className={twMerge(clsx(
              'flex max-h-[calc(100dvh-2rem)] w-full min-w-0 animate-sheet-up flex-col rounded-t-sheet border border-line bg-surface-1 shadow-elevation-3 sm:animate-scale-in sm:rounded-sheet',
              sizes[size],
            ))}
          >
            <DialogCounter />
            <div className="shrink-0 border-b border-line px-4 py-3 sm:px-5">
              {header}
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  {eyebrow ? <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-accent-text">{eyebrow}</p> : null}
                  <DialogPrimitive.Title className="break-words text-lg font-semibold text-ink-hi">{title}</DialogPrimitive.Title>
                </div>
                <DialogPrimitive.Close asChild>
                  <Button type="button" variant="ghost" size="icon" className="shrink-0" aria-label={t.common.close}>
                    <X className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </DialogPrimitive.Close>
              </div>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 text-sm text-ink-mid sm:px-5">{children}</div>
            {footer ? (
              <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-line px-4 py-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] sm:px-5">{footer}</div>
            ) : null}
          </DialogPrimitive.Content>
        </DialogPrimitive.Overlay>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
