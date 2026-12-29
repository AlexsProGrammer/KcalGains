import 'fake-indexeddb/auto'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { HistoryList, selectHistory } from '@/components/history/HistoryList'
import { addDays, toDateKey } from '@/utils/dates'

const today = toDateKey()
const entries = Array.from({ length: 500 }, (_, index) => ({ id: String(index), date: addDays(today, -index) })).reverse()

afterEach(cleanup)

const rows = () => screen.queryAllByRole('button', { name: /^entry \d+/ })

describe('history list', () => {
  it('limits to the range, today included', () => {
    expect(selectHistory(entries, (entry) => entry.date, 7, today).map((entry) => entry.id)).toEqual(['0', '1', '2', '3', '4', '5', '6'])
    expect(selectHistory(entries, (entry) => entry.date, 'all', today)).toHaveLength(500)
  })

  it('shows the newest 20 of 500, grouped by month, and more on request', () => {
    render(
      <HistoryList
        title="History" entries={entries} days="all" dateOf={(entry) => entry.date}
        describe={(entry) => ({ name: `entry ${entry.id}`, detail: entry.date })}
        onOpen={() => {}} onDelete={() => {}} onAdd={() => {}} addLabel="Add" emptyText="Nothing"
      />,
    )

    expect(rows()).toHaveLength(20)
    expect(rows()[0].textContent).toContain('entry 0')
    expect(screen.getAllByRole('heading', { level: 3 }).length).toBeGreaterThan(0)

    fireEvent.click(screen.getByRole('button', { name: 'Show more' }))
    expect(rows()).toHaveLength(40)
  })
})
