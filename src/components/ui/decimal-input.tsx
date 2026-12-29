import { useState, type InputHTMLAttributes } from 'react'
import { TextInput } from '@/components/ui/field'
import { useT } from '@/i18n'
import { parseDecimal } from '@/utils/format'

type BaseProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'>

/** The form in which text fields store a number: with a point. */
const canonical = (text: string) => text.trim().replace(',', '.')

/**
 * For forms that keep the field as text. They get "80.5" for a typed "80,5" and
 * can check it with `Number`; anything that is not a number is passed on as it is.
 */
export function DecimalTextInput({ value, onText, onBlur, ...props }: BaseProps & { value: string; onText: (text: string) => void }) {
  const { format } = useT()
  const [typed, setTyped] = useState<string | null>(null)
  const localized = () => (Number.isNaN(parseDecimal(value)) ? value : format.input(Number(value)))

  return (
    <TextInput
      {...props}
      inputMode="decimal"
      value={typed !== null && canonical(typed) === value ? typed : localized()}
      onChange={(event) => {
        setTyped(event.target.value)
        onText(canonical(event.target.value))
      }}
      onBlur={(event) => {
        setTyped(null)
        onBlur?.(event)
      }}
    />
  )
}

type Props = BaseProps & {
  value: number | undefined
  /** `NaN` while the field is empty or not a number. */
  onValue: (value: number) => void
}

/** A number field that takes "80,5" in every browser. It keeps what was typed, such as "80,". */
export function DecimalInput({ value, onValue, onBlur, ...props }: Props) {
  const { format } = useT()
  const [typed, setTyped] = useState<string | null>(null)
  const current = value ?? Number.NaN
  const meant = typed === null ? null : parseDecimal(typed)
  // Typed text stands while it still means the value; an emptied field may mean 0.
  const stands = meant !== null && (Object.is(meant, current) || (Number.isNaN(meant) && current === 0))

  return (
    <TextInput
      {...props}
      inputMode="decimal"
      value={stands ? typed! : format.input(current)}
      onChange={(event) => {
        setTyped(event.target.value)
        onValue(parseDecimal(event.target.value))
      }}
      onBlur={(event) => {
        setTyped(null)
        onBlur?.(event)
      }}
    />
  )
}
