import 'fake-indexeddb/auto'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { WorkoutEditorDialog } from '@/components/workout/WorkoutEditorDialog'
import { db } from '@/db'

const legacy = { id: 'old', date: '2026-12-01', title: 'Old', type: 'strength' as const, durationMinutes: 30, sets: [{ weight: 100, reps: 8 }] }

beforeEach(async () => {
  await db.open()
  await db.workouts.clear()
  await db.workouts.add(legacy)
})

afterEach(cleanup)

describe('workout editor', () => {
  it('keeps the older flat format when such a workout is edited', async () => {
    const onClose = vi.fn()
    render(<WorkoutEditorDialog workout={legacy} onClose={onClose} />)

    fireEvent.change(screen.getByDisplayValue('100'), { target: { value: '105' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    await expect.poll(() => onClose.mock.calls.length).toBe(1)
    const stored = await db.workouts.get('old')
    expect(stored).toMatchObject({ durationMinutes: 30, sets: [{ weight: 105, reps: 8 }] })
    expect(stored).not.toHaveProperty('exercises')
  })
})
