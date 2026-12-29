import { z } from 'zod'

export const INSTALL_BANNER_KEY = 'kcalgains.installBanner'
export const SNOOZE_DAYS = 30
export const MAX_DISMISSALS = 2

const StateSchema = z.object({ count: z.number().int().min(0), dismissedAt: z.number() })

function read() {
  try {
    const parsed = StateSchema.safeParse(JSON.parse(window.localStorage.getItem(INSTALL_BANNER_KEY) ?? 'null'))
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}

/** Closed once, it comes back after 30 days. Closed twice, it stays away. */
export function isInstallBannerSnoozed(now = Date.now()): boolean {
  const state = read()
  if (!state) return false
  return state.count >= MAX_DISMISSALS || now - state.dismissedAt < SNOOZE_DAYS * 86_400_000
}

export function dismissInstallBanner(now = Date.now()): void {
  try {
    window.localStorage.setItem(INSTALL_BANNER_KEY, JSON.stringify({ count: (read()?.count ?? 0) + 1, dismissedAt: now }))
  } catch {
    // Storage may be unavailable; the banner then only stays closed until the next start.
  }
}
