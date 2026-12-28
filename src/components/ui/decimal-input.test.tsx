import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { DecimalInput, DecimalTextInput } from '@/components/ui/decimal-input'

function Numeric() {
  const [value, setValue] = useState(0)
  return <><DecimalInput aria-label="kg" value={value} onValue={(next) => setValue(next || 0)} /><output>{value}</output></>
}

function Textual() {
  const [value, setValue] = useState('')
  return <><DecimalTextInput aria-label="g" value={value} onText={setValue} /><output>{value}</output></>
}

const type = (value: string) => fireEvent.change(screen.getByRole('textbox'), { target: { value } })
const field = () => screen.getByRole<HTMLInputElement>('textbox').value
const stored = () => screen.getByRole('status').textContent

describe('decimal fields', () => {
  afterEach(cleanup)

  it('accepts a comma and keeps the typed text', () => {
    render(<Numeric />)
    for (const text of ['', '8', '80', '80,', '80,5']) {
      type(text)
      expect(field()).toBe(text)
    }
    expect(stored()).toBe('80.5')
  })

  it('stores text with a point and leaves wrong input for validation', () => {
    render(<Textual />)
    type('80,5')
    expect([field(), stored()]).toEqual(['80,5', '80.5'])
    type('1,2,3')
    expect(field()).toBe('1,2,3')
    expect(Number(stored())).toBeNaN()
  })
})
