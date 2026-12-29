import { lazy } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from '@/components/app-shell/AppShell'
import { LazyBoundary } from '@/components/app-shell/LazyBoundary'
import { OnboardingPage } from '@/components/onboarding/LazyOnboardingPage'
import { TodayPage } from '@/components/today/TodayPage'

// Today is the start page and part of the first download; the others load when opened.
const NutritionPage = lazy(() => import('@/components/nutrition/NutritionPage').then((module) => ({ default: module.NutritionPage })))
const TrainPage = lazy(() => import('@/components/train/TrainPage').then((module) => ({ default: module.TrainPage })))
const PlansPage = lazy(() => import('@/components/train/PlansPage').then((module) => ({ default: module.PlansPage })))
const ProgressPage = lazy(() => import('@/components/progress/ProgressPage').then((module) => ({ default: module.ProgressPage })))
const MorePage = lazy(() => import('@/components/more/MorePage').then((module) => ({ default: module.MorePage })))

/** The key at the call sites resets a failed page when another one is opened. */
function RoutePage({ element }: { element: React.ReactNode }) {
  return <LazyBoundary>{element}</LazyBoundary>
}

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route path="/" element={<Navigate to="/today" replace />} />
        <Route path="/today" element={<RoutePage key="TodayPage" element={<TodayPage />} />} />
        <Route path="/nutrition" element={<RoutePage key="NutritionPage" element={<NutritionPage />} />} />
        <Route path="/train" element={<RoutePage key="TrainPage" element={<TrainPage />} />} />
        <Route path="/train/plans" element={<RoutePage key="PlansPage" element={<PlansPage />} />} />
        <Route path="/progress" element={<RoutePage key="ProgressPage" element={<ProgressPage />} />} />
        <Route path="/more" element={<Navigate to="/more/profile" replace />} />
        <Route path="/more/:section" element={<RoutePage key="MorePage" element={<MorePage />} />} />
        <Route path="/onboarding" element={<RoutePage key="OnboardingPage" element={<OnboardingPage modalMode />} />} />
      </Route>
    </Routes>
  )
}
