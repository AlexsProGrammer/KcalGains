import * as Tabs from '@radix-ui/react-tabs'
import { clsx } from 'clsx'
import { useEffect, useRef, useState } from 'react'
import { twMerge } from 'tailwind-merge'

type SegmentedProps = {
  value: string
  onValueChange: (value: string) => void
  items: Array<{ value: string; label: string }>
  className?: string
}

const FADE = '1.5rem'

export function SegmentedControl({ value, onValueChange, items, className }: SegmentedProps) {
  const listRef = useRef<HTMLDivElement>(null)
  const [more, setMore] = useState({ left: false, right: false })

  function measure() {
    const list = listRef.current
    if (!list) return
    const left = list.scrollLeft > 1
    const right = list.scrollLeft + list.clientWidth < list.scrollWidth - 1
    setMore((current) => (current.left === left && current.right === right ? current : { left, right }))
  }

  // Changes when the tabs or their labels do, not on every render of the page.
  const itemsKey = items.map((item) => item.label).join('|')

  useEffect(() => {
    const list = listRef.current
    if (!list) return

    // Scrolls the list only; scrollIntoView would move the page as well.
    function reveal() {
      const active = list!.querySelector<HTMLElement>('[data-state="active"]')
      if (active) {
        const listBox = list!.getBoundingClientRect()
        const box = active.getBoundingClientRect()
        const margin = 24
        if (box.left < listBox.left + margin) list!.scrollLeft += box.left - listBox.left - margin
        else if (box.right > listBox.right - margin) list!.scrollLeft += box.right - listBox.right + margin
      }
      measure()
    }

    reveal()
    if (typeof ResizeObserver === 'undefined') return
    // The tabs too: they grow when the web font arrives.
    const observer = new ResizeObserver(reveal)
    for (const element of [list, ...list.children]) observer.observe(element)
    return () => observer.disconnect()
  }, [value, itemsKey])

  const mask = `linear-gradient(to right, ${more.left ? 'transparent' : 'black'}, black ${FADE}, black calc(100% - ${FADE}), ${more.right ? 'transparent' : 'black'})`

  return (
    <Tabs.Root value={value} onValueChange={onValueChange} className={twMerge(clsx('inline-flex min-w-0 max-w-full rounded-full border border-line bg-surface-1 p-1', className))}>
      <Tabs.List
        ref={listRef}
        onScroll={measure}
        className="scrollbar-none flex min-w-0 items-center gap-1 overflow-x-auto rounded-full"
        style={more.left || more.right ? { maskImage: mask, WebkitMaskImage: mask } : undefined}
      >
        {items.map((item) => (
          <Tabs.Trigger
            key={item.value}
            value={item.value}
            className="min-h-[36px] shrink-0 rounded-full px-3 text-sm font-medium text-ink-mid transition-colors data-[state=active]:bg-accent-fill data-[state=active]:text-accent-contrast"
          >
            {item.label}
          </Tabs.Trigger>
        ))}
      </Tabs.List>
    </Tabs.Root>
  )
}
