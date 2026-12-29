/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest'

const sources = import.meta.glob<string>(['/src/components/**/*.{ts,tsx}', '!/src/components/**/*.test.{ts,tsx}'], {
  query: '?raw',
  import: 'default',
  eager: true,
})

const PALETTE = 'slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose'
const PROPERTY = 'text|bg|border|ring|outline|from|via|to|fill|stroke|divide|accent|placeholder|shadow|decoration|caret'

/** Palette classes, black and white, and literal colour values ignore the user's settings. */
const FIXED = new RegExp(`(?<![\\w-])(?:${PROPERTY})-(?:(?:${PALETTE})-\\d{2,3}|white|black)(?![\\w-])|#[0-9a-fA-F]{6}(?![0-9a-fA-F])|rgba?\\(\\s*\\d`, 'g')

describe('component colours', () => {
  it('recognises fixed colours', () => {
    expect('focus:border-emerald-400 bg-white/10 text-ink-hi fill="#8884d8" rgba(2,6,23,0.4) rgb(var(--line))'.match(FIXED)).toEqual([
      'border-emerald-400', 'bg-white', '#8884d8', 'rgba(2',
    ])
  })

  it('all follow the design tokens', () => {
    const offenders = Object.entries(sources).flatMap(([path, source]) => (source.match(FIXED) ?? []).map((match) => `${path} ${match}`))

    expect(Object.keys(sources).length).toBeGreaterThan(50)
    expect(offenders).toEqual([])
  })
})
