import { Component, Suspense, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useT } from '@/i18n'

/** Also shown when a file of an old version cannot be loaded after an update. */
function LoadError() {
  const { t } = useT()
  return (
    <div role="alert" className="flex min-h-[40vh] items-center justify-center p-6">
      <div className="w-full max-w-md rounded-xl border border-line bg-surface-1 p-6 text-center">
        <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-accent-text">{t.app.somethingWentWrong}</p>
        <h2 className="text-xl font-semibold text-ink-hi">{t.app.pageCouldNotLoad}</h2>
        <p className="mt-2 text-sm text-ink-mid">{t.app.reloadToContinue}</p>
        <Button className="mt-5" onClick={() => window.location.reload()}>{t.app.reload}</Button>
      </div>
    </div>
  )
}

function PageSkeleton() {
  return (
    <div className="space-y-4" data-testid="page-skeleton" aria-busy="true">
      <Skeleton className="h-10 w-1/2" />
      <Skeleton className="h-40" />
      <Skeleton className="h-40" />
    </div>
  )
}

class ErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean }> {
  state = { hasError: false }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  render() {
    return this.state.hasError ? <LoadError /> : this.props.children
  }
}

/** Wraps anything that loads on demand or could fail while rendering. */
export function LazyBoundary({ children, fallback = <PageSkeleton /> }: { children: ReactNode; fallback?: ReactNode }) {
  return (
    <ErrorBoundary>
      <Suspense fallback={fallback}>{children}</Suspense>
    </ErrorBoundary>
  )
}
