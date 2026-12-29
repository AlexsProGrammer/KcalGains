import { lazy } from 'react'

export const OnboardingPage = lazy(() => import('@/components/onboarding/OnboardingPage').then((module) => ({ default: module.OnboardingPage })))
