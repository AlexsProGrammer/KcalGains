import { beforeEach, describe, expect, it } from 'vitest'
import { dismissInstallBanner, INSTALL_BANNER_KEY, isInstallBannerSnoozed } from '@/services/installBanner'

const DAY = 86_400_000

describe('install banner', () => {
  beforeEach(() => window.localStorage.clear())

  it('returns 30 days after the first close', () => {
    expect(isInstallBannerSnoozed(0)).toBe(false)
    dismissInstallBanner(0)
    expect(isInstallBannerSnoozed(29 * DAY)).toBe(true)
    expect(isInstallBannerSnoozed(30 * DAY)).toBe(false)
  })

  it('stays away after the second close', () => {
    dismissInstallBanner(0)
    dismissInstallBanner(30 * DAY)
    expect(isInstallBannerSnoozed(1000 * DAY)).toBe(true)
  })

  it('ignores a broken stored value', () => {
    window.localStorage.setItem(INSTALL_BANNER_KEY, '{oops')
    expect(isInstallBannerSnoozed()).toBe(false)
  })
})
