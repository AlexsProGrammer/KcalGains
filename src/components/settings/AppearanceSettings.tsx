import { getLabels } from '@/i18n/labels'
import { Palette } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Field, SelectInput } from '@/components/ui/field'
import { useSettings } from '@/hooks/useSettings'
import { useT } from '@/i18n'
import { ACCENT_OPTIONS } from '@/theme/accents'
import type { AppSettings, Density, Locale, MicronutrientView, ReduceMotion, TodayHero } from '@/types'

/** Every choice applies and is saved at once. The fields show what is stored, so a failed save keeps the last value. */
export function AppearanceSettings() {
  const { t } = useT()
  const { settings, setSetting } = useSettings()
  const [result, setResult] = useState<{ ok: boolean } | null>(null)

  useEffect(() => {
    if (!result?.ok) return
    const timeout = window.setTimeout(() => setResult(null), 2000)
    return () => window.clearTimeout(timeout)
  }, [result])

  async function save<Key extends keyof AppSettings>(key: Key, value: AppSettings[Key]) {
    try {
      await setSetting(key, value)
      setResult({ ok: true })
    } catch (error) {
      console.error('Failed to save the appearance.', error)
      setResult({ ok: false })
    }
  }

  return (
    <Card>
      <CardHeader icon={<Palette />} title={t.more.appearanceTitle} />
      <CardContent className="space-y-4">
        <div>
          <p className="mb-2 text-xs font-medium uppercase tracking-[0.08em] text-ink-low">{t.more.accent}</p>
          <div className="grid grid-cols-4 gap-2">
            {ACCENT_OPTIONS.map((option) => {
              const active = settings.accent === option.value
              return (
                <Button
                  key={option.value}
                  type="button"
                  variant={active ? 'primary' : 'secondary'}
                  aria-pressed={active}
                  className="justify-start gap-2 px-2 py-2"
                  onClick={() => void save('accent', option.value)}
                >
                  <span className="h-4 w-4 rounded-full border border-line-strong" style={{ backgroundColor: option.swatch }} />
                  <span className="text-[11px]">{getLabels(t).accent[option.value]}</span>
                </Button>
              )
            })}
          </div>
        </div>

        <Field label={t.more.language}>
          <SelectInput value={settings.locale} onChange={(event) => void save('locale', event.target.value as Locale)}>
            <option value="en">{t.more.english}</option>
            <option value="de">{t.more.deutsch}</option>
          </SelectInput>
        </Field>

        <Field label={t.more.density}>
          <SelectInput value={settings.density} onChange={(event) => void save('density', event.target.value as Density)}>
            <option value="comfortable">{t.more.comfortable}</option>
            <option value="compact">{t.more.compact}</option>
          </SelectInput>
        </Field>

        <Field label={t.more.motion}>
          <SelectInput value={settings.reduceMotion} onChange={(event) => void save('reduceMotion', event.target.value as ReduceMotion)}>
            <option value="system">{t.more.motionSystem}</option>
            <option value="on">{t.more.reduceAlways}</option>
            <option value="off">{t.more.allowMotion}</option>
          </SelectInput>
        </Field>

        <Field label={t.more.todayHero}>
          <SelectInput value={settings.todayHero} onChange={(event) => void save('todayHero', event.target.value as TodayHero)}>
            <option value="ring">{t.more.heroRing}</option>
            <option value="weight">{t.more.heroWeight}</option>
            <option value="stats">{t.more.heroStats}</option>
            <option value="streak">{t.more.heroStreak}</option>
          </SelectInput>
        </Field>

        <Field label={t.more.microView}>
          <SelectInput value={settings.micronutrientView} onChange={(event) => void save('micronutrientView', event.target.value as MicronutrientView)}>
            <option value="radar">{t.more.viewRadar}</option>
            <option value="list">{t.more.viewList}</option>
          </SelectInput>
        </Field>

        <p role="status" className={`min-h-5 text-right text-sm ${result?.ok === false ? 'text-danger' : 'text-success'}`}>
          {result ? (result.ok ? t.more.settingsSaved : t.more.settingsSaveFailed) : ''}
        </p>
      </CardContent>
    </Card>
  )
}
