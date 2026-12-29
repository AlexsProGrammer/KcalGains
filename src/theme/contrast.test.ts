/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const css = readFileSync('src/index.css', 'utf8')

function luminance(token: string): number {
  const channels = new RegExp(`--${token}: (\\d+) (\\d+) (\\d+);`).exec(css)!.slice(1).map(Number)
  const [r, g, b] = channels.map((value) => {
    const c = value / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

const contrast = (a: string, b: string) => {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (high + 0.05) / (low + 0.05)
}

describe('text contrast', () => {
  for (const ink of ['ink-hi', 'ink-mid', 'ink-low']) {
    for (const surface of ['surface-0', 'surface-1', 'surface-2', 'surface-3']) {
      it(`${ink} on ${surface} is readable as small text`, () => {
        expect(contrast(ink, surface)).toBeGreaterThanOrEqual(4.5)
      })
    }
  }
})
