export const ACCENT_OPTIONS = [
  { value: 'emerald', swatch: '#34d399' },
  { value: 'lime', swatch: '#a3e635' },
  { value: 'teal', swatch: '#2dd4bf' },
  { value: 'cyan', swatch: '#22d3ee' },
  { value: 'violet', swatch: '#a78bfa' },
  { value: 'amber', swatch: '#fbbf24' },
  { value: 'rose', swatch: '#fb7185' },
  { value: 'blue', swatch: '#60a5fa' },
] as const

export type AccentName = (typeof ACCENT_OPTIONS)[number]['value']

export const DEFAULT_ACCENT: AccentName = 'emerald'
