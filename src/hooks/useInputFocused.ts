import { useEffect, useState } from 'react'

const NOT_TYPED_INTO = ['button', 'checkbox', 'radio', 'range', 'submit', 'reset', 'file']

function takesText(element: Element | null): boolean {
  if (element instanceof HTMLInputElement) return !NOT_TYPED_INTO.includes(element.type)
  return element instanceof HTMLTextAreaElement || element instanceof HTMLSelectElement
}

/** True while the user is in a field, when the keyboard leaves little room. */
export function useInputFocused(): boolean {
  const [focused, setFocused] = useState(false)

  useEffect(() => {
    let timer = 0
    // Focus moves in two events; look once both are done.
    const update = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => setFocused(takesText(document.activeElement)))
    }
    document.addEventListener('focusin', update)
    document.addEventListener('focusout', update)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('focusin', update)
      document.removeEventListener('focusout', update)
    }
  }, [])

  return focused
}
