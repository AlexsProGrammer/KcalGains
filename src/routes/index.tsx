import { useT } from '@/i18n'
import { Component, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from '@/components/app-shell/AppShell'
import { MorePage } from '@/components/more/MorePage'
import { OnboardingPage } from '@/components/onboarding/OnboardingPage'
import { TodayPage } from '@/components/today/TodayPage'
import { NutritionPage } from '@/components/nutrition/NutritionPage'
import { TrainPage } from '@/components/train/TrainPage'
import { PlansPage } from '@/components/train/PlansPage'
import { ProgressPage } from '@/components/progress/ProgressPage'
import { Button } from '@/components/ui/button'

function RouteError() {
  const { t } = useT()
  return (
    <div className="flex min-h-[40vh] items-center justify-center p-6">
      <div className="w-full max-w-md rounded-xl border border-line bg-surface-1 p-6 text-center">
        <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-accent-text">{t.app.somethingWentWrong}</p>
        <h2 className="text-xl font-semibold text-ink-hi">{t.app.pageCouldNotLoad}</h2>
        <p className="mt-2 text-sm text-ink-mid">{t.app.tryAgain}</p>
        <Button className="mt-5" onClick={() => window.location.reload()}>
          {t.common.refresh}
        </Button>
      </div>
    </div>
  )
}

class RouteErrorBoundary extends Component<{ children: React.ReactNode }, { hasError: boolean }> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  render() {
    if (this.state.hasError) {
      return <RouteError />
    }

    return this.props.children
  }
}

function RoutePage({ element }: { element: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="min-h-[40vh] animate-pulse rounded-xl bg-surface-1" />}>
      <RouteErrorBoundary>{element}</RouteErrorBoundary>
    </Suspense>
  )
}

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route path="/" element={<Navigate to="/today" replace />} />
        <Route path="/today" element={<RoutePage element={<TodayPage />} />} />
        <Route path="/nutrition" element={<RoutePage element={<NutritionPage />} />} />
        <Route path="/train" element={<RoutePage element={<TrainPage />} />} />
<Route path="/train/plans" element={<RoutePage element={<PlansPage />} />} />
        <Route path="/progress" element={<RoutePage element={<ProgressPage />} />} />
        <Route path="/more" element={<Navigate to="/more/profile" replace />} />
        <Route path="/more/:section" element={<RoutePage element={<MorePage />} />} />
        <Route path="/onboarding" element={<RoutePage element={<OnboardingPage modalMode />} />} />
      </Route>
    </Routes>
  )
}
