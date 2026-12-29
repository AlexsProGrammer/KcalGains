/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest'

const sources = import.meta.glob<string>('/src/**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true })

// The project has no ESLint, so this test stands in for a lint rule.
describe('date keys', () => {
  it('are never derived from a UTC timestamp', () => {
    const utcDay = /toISOString\(\)\s*\.(slice\(0,\s*10\)|split\(['"]T)/
    const offenders = Object.entries(sources)
      .filter(([, source]) => utcDay.test(source))
      .map(([path]) => path)

    expect(Object.keys(sources).length).toBeGreaterThan(50)
    // emaCalculations converts to and from UTC consistently.
    expect(offenders).toEqual(['/src/utils/emaCalculations.ts'])
  })
})
