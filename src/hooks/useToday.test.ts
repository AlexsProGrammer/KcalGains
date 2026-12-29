import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useToday } from '@/hooks/useToday'

describe('useToday', () => {
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
  })

  it('moves to the next day at local midnight', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 6, 15, 23, 59, 50))
    const { result } = renderHook(() => useToday())
    expect(result.current).toBe('2026-07-15')

    act(() => void vi.advanceTimersByTime(11_000))
    expect(result.current).toBe('2026-07-16')
  })

  it('catches up when the app becomes visible after sleeping', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 6, 15, 12))
    const { result } = renderHook(() => useToday())

    vi.setSystemTime(new Date(2026, 6, 18, 8))
    act(() => void document.dispatchEvent(new Event('visibilitychange')))
    expect(result.current).toBe('2026-07-18')
  })
})
