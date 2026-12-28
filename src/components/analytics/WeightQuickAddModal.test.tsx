import 'fake-indexeddb/auto'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { WeightQuickAddModal } from '@/components/analytics/WeightQuickAddModal'
import { db } from '@/db'

const entry = (date: string, weightKg: number, note?: string) => ({ id: `weight-${date}`, date, weightKg, smoothedWeightKg: weightKg, note })

const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })
const field = (label: string) => screen.getByLabelText(label) as HTMLInputElement
const save = () => fireEvent.submit(field('Weight (kg)').closest('form')!)

beforeEach(async () => {
  await db.open()
  await db.weightLogs.clear()
  await db.weightLogs.add(entry('2026-12-20', 80, 'Morning'))
})

afterEach(cleanup)

describe('weight dialog', () => {
  it('prefills the entry of the day and accepts a comma', async () => {
    const onClose = vi.fn()
    render(<WeightQuickAddModal open onClose={onClose} defaultDate="2026-12-20" />)
    await expect.poll(() => field('Weight (kg)').value).toBe('80')
    expect(field('Note').value).toBe('Morning')

    type('Weight (kg)', '80,5')
    save()
    await expect.poll(() => onClose.mock.calls.length).toBe(1)
    expect(await db.weightLogs.toArray()).toMatchObject([{ date: '2026-12-20', weightKg: 80.5, note: 'Morning' }])
  })

  it('does not overwrite another day when an entry is moved onto it', async () => {
    await db.weightLogs.add(entry('2026-12-21', 90))
    render(<WeightQuickAddModal open onClose={() => {}} entry={entry('2026-12-20', 80, 'Morning')} />)

    type('Date', '2026-12-21')
    save()
    expect((await screen.findByRole('alert')).textContent).toBe('There is already an entry for that date.')
    expect((await db.weightLogs.toArray()).map((row) => row.weightKg)).toEqual([80, 90])
  })
})
