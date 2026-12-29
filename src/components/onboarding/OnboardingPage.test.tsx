import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { OnboardingPage } from '@/components/onboarding/OnboardingPage'
import { db } from '@/db'
import { getWeekStart, toDateKey } from '@/utils/dates'

const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }))
const type = (label: string | RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })
const heading = (name: string) => screen.findByRole('heading', { name })

async function openWizard() {
  render(<MemoryRouter><OnboardingPage /></MemoryRouter>)
  await heading('Welcome')
}

/** Fills the wizard up to the last step. */
async function fillWizard(weight = '80') {
  click(/continue/i)
  type(/height/i, '180')
  type(/birth year/i, '1995')
  type(/^sex/i, 'male')
  click(/continue/i)
  click(/continue/i) // activity
  click(/continue/i) // goal
  click(/continue/i) // health
  await heading('First weight')
  type(/weight \(kg\)/i, weight)
  click(/continue/i)
  await heading('Theme')
}

async function finish() {
  click(/finish setup/i)
  await expect.poll(async () => (await db.settings.get('app-settings'))?.onboardingCompleted).toBe(true)
}

beforeEach(async () => {
  await db.open()
  await Promise.all(db.tables.map((table) => table.clear()))
  localStorage.clear()
  sessionStorage.clear()
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('setup wizard', () => {
  it('can be finished on an empty database and saves profile, weight and plan', async () => {
    // Mid-week, so that the starter plan has days before today.
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 30, 12) })
    await openWizard()
    await fillWizard()
    await finish()

    expect(await db.profile.toArray()).toMatchObject([{ heightCm: 180, birthYear: 1995, sex: 'male', weightKg: 80 }])
    expect(await db.weightLogs.toArray()).toMatchObject([{ date: toDateKey(), weightKg: 80, smoothedWeightKg: 80 }])
    expect(await db.trainingPlans.toArray()).toMatchObject([{ weekStart: getWeekStart(toDateKey()) }])
    // Plan days are calculated, not copied.
    expect(await db.trainingContext.count()).toBe(0)
    expect((await db.settings.get('app-settings'))?.activePlanId).toBe((await db.trainingPlans.toArray())[0].id)
  })

  it('says what is wrong next to each invalid field', async () => {
    await openWizard()
    click(/continue/i)
    click(/continue/i)
    expect(screen.getByText('Enter a height between 80 and 260 cm.')).toBeTruthy()
    expect(screen.getByText(/Enter a birth year between 1900 and/)).toBeTruthy()
    expect(screen.getByText('Choose an option.')).toBeTruthy()

    type(/height/i, '20')
    type(/birth year/i, '1995')
    type(/^sex/i, 'female')
    click(/continue/i)
    expect(screen.getByRole('heading', { name: 'Body details' })).toBeTruthy()

    type(/height/i, '170')
    click(/continue/i)
    click(/continue/i)
    click(/continue/i)
    click(/continue/i)
    await heading('First weight')
    type(/weight \(kg\)/i, '12')
    click(/continue/i)
    expect(screen.getByText('Enter a weight between 30 and 350 kg.')).toBeTruthy()
  })

  it('prefills on a second run and leaves the plan and training days alone', async () => {
    await openWizard()
    await fillWizard()
    await finish()
    cleanup()

    const plans = await db.trainingPlans.toArray()
    await db.trainingContext.put({ id: 'manual', date: toDateKey(), sportType: 'cardio', intensity: 'moderate', durationMinutes: 60, seasonPhase: 'offseason' })

    await openWizard()
    click(/continue/i)
    expect((screen.getByLabelText(/height/i) as HTMLInputElement).value).toBe('180')
    click(/continue/i)
    click(/continue/i)
    click(/continue/i)
    click(/continue/i)
    await heading('First weight')
    type(/weight \(kg\)/i, '78')
    click(/continue/i)
    await heading('Theme')
    expect((screen.getByLabelText(/create a starter plan/i) as HTMLInputElement).checked).toBe(false)
    click(/finish setup/i)

    await expect.poll(async () => (await db.weightLogs.toArray()).map((entry) => entry.weightKg)).toEqual([78])
    expect(await db.trainingPlans.toArray()).toEqual(plans)
    expect((await db.trainingContext.where('date').equals(toDateKey()).first())?.sportType).toBe('cardio')
  })

  it('does not add a weight entry when a second run leaves the weight unchanged', async () => {
    await db.weightLogs.add({ id: 'old', date: '2026-07-01', weightKg: 80, smoothedWeightKg: 80 })
    await openWizard()
    await fillWizard('80')
    await finish()

    expect(await db.weightLogs.count()).toBe(1)
  })

  it('saves nothing when one of the writes fails', async () => {
    const spy = vi.spyOn(db.trainingPlans, 'put').mockRejectedValue(new Error('full'))
    await openWizard()
    await fillWizard()
    click(/finish setup/i)

    expect(await screen.findByText(/could not be saved/)).toBeTruthy()
    expect(await db.profile.count()).toBe(0)
    expect(await db.weightLogs.count()).toBe(0)
    expect(await db.trainingPlans.count()).toBe(0)
    spy.mockRestore()
  })

  it('can be skipped from any step', async () => {
    await openWizard()
    click(/continue/i)
    click(/skip for now/i)

    await expect.poll(async () => (await db.settings.get('app-settings'))?.onboardingDismissed).toBe(true)
    expect(await db.profile.count()).toBe(0)
  })
})
