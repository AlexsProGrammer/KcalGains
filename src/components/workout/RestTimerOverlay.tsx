import { X } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { Floating } from '@/components/app-shell/FloatingArea'
import { Button } from '@/components/ui/button'
import { useT } from '@/i18n'

type RestTimerProps = {
  seconds: number
  onExtend: () => void
  onStop: () => void
}

export function RestTimerOverlay({ seconds, onExtend, onStop }: RestTimerProps) {
  const { t } = useT()
  const previous = useRef(seconds)
  useEffect(() => {
    if (previous.current > 0 && seconds === 0) {
      if ('vibrate' in navigator) navigator.vibrate?.(250)
      try { const context = new AudioContext(); const oscillator = context.createOscillator(); oscillator.connect(context.destination); oscillator.frequency.value = 660; oscillator.start(); oscillator.stop(context.currentTime + 0.15) } catch { /* Audio may be unavailable. */ }
    }
    previous.current = seconds
  }, [seconds])
  if (seconds <= 0) return null

  function stop() {
    // Stopped by hand, so no signal that the rest is over.
    previous.current = 0
    onStop()
  }

  return (
    <Floating>
      <div data-testid="rest-timer" className="order-4 flex items-center gap-1 rounded-full border border-accent/40 bg-surface-2 py-1 pl-4 pr-1 text-sm font-semibold text-accent-text shadow-elevation-3">
        <span className="num mr-2">{t.train.restTimer.replace('{time}', `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`)}</span>
        <Button type="button" variant="ghost" size="icon" onClick={onExtend} aria-label={t.train.restExtend}>+30</Button>
        <Button type="button" variant="ghost" size="icon" onClick={stop} aria-label={t.train.restStop}><X className="h-4 w-4" aria-hidden="true" /></Button>
      </div>
    </Floating>
  )
}
