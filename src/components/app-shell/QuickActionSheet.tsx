import { BarChart3, Camera, Dumbbell, UtensilsCrossed, Weight, Sparkles } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { useT } from '@/i18n'

type QuickActionSheetProps = {
  open: boolean
  onClose: () => void
}

export function QuickActionSheet({ open, onClose }: QuickActionSheetProps) {
  const { t } = useT()
  const navigate = useNavigate()
  const location = useLocation()

  const actions = [
    { label: t.quickActions.logMeal, icon: UtensilsCrossed, tone: 'primary', action: 'meal' },
    { label: t.quickActions.logWeight, icon: Weight, tone: 'secondary', action: 'weight' },
    { label: t.quickActions.startWorkout, icon: Dumbbell, tone: 'secondary', action: 'workout' },
    { label: t.quickActions.scanBarcode, icon: Camera, tone: 'secondary', action: 'barcode' },
    { label: t.quickActions.aiImport, icon: Sparkles, tone: 'secondary', action: 'ai' },
  ] as const

  const handleAction = (action: (typeof actions)[number]['action']) => {
    onClose()

    switch (action) {
      case 'meal':
        navigate('/nutrition?tab=log', { replace: false })
        break
      case 'weight':
        if (location.pathname === '/today') {
          const nextUrl = '/today?weight=quick-add'
          window.history.pushState({}, '', nextUrl)
          window.dispatchEvent(new PopStateEvent('popstate'))
        } else {
          navigate('/today?weight=quick-add', { replace: false })
        }
        break
      case 'workout':
        navigate('/train', { replace: false })
        break
      case 'barcode':
        navigate('/nutrition?tab=barcode', { replace: false })
        break
      case 'ai':
        navigate('/more/ai', { replace: false })
        break
      default:
        break
    }
  }

  return (
    <Dialog open={open} onClose={onClose} eyebrow={t.shell.quickActions} title={t.shell.quickActionsPrompt}>
      <div className="grid gap-3 sm:grid-cols-2">
        {actions.map(({ label, icon: Icon, tone, action }) => (
          <Button
            key={action}
            variant={tone === 'primary' ? 'primary' : 'secondary'}
            className="justify-start gap-3 px-4 py-3"
            onClick={() => handleAction(action)}
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-accent/10 text-accent-text">
              <Icon className="h-4 w-4" />
            </span>
            <span className="flex-1 text-left">{label}</span>
            <BarChart3 className="h-4 w-4 opacity-60" />
          </Button>
        ))}
      </div>
    </Dialog>
  )
}
