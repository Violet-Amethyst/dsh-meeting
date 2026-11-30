import { useRef, type PointerEvent } from 'react'
import { clampSplitHeight, SPLIT_DEFAULT, SPLIT_MAX, SPLIT_MIN } from './panels.ts'

export function SplitDivider({ label, controls, value, resize, save }: {
  label: string
  controls: string
  value: number
  resize(percent: number): void
  save(percent: number): void
}) {
  const drag = useRef<{ id: number; y: number; height: number; start: number } | null>(null)
  function heightAt(event: PointerEvent<HTMLDivElement>, current: NonNullable<typeof drag.current>) {
    return clampSplitHeight(current.start + 100 * (event.clientY - current.y) / current.height)
  }
  return <div className="meeting-split-handle" role="separator" tabIndex={0} aria-orientation="horizontal"
    aria-label={label} aria-controls={controls} aria-valuemin={SPLIT_MIN} aria-valuemax={SPLIT_MAX} aria-valuenow={value}
    title={label}
    onPointerDown={event => {
      if (!event.isPrimary || event.button !== 0) return
      const handle = event.currentTarget
      const bar = handle.parentElement!
      const height = bar.parentElement!.getBoundingClientRect().height - bar.getBoundingClientRect().height
      if (height <= 0) return
      event.preventDefault()
      handle.focus({ preventScroll: true })
      handle.setPointerCapture(event.pointerId)
      drag.current = { id: event.pointerId, y: event.clientY, height, start: value }
      handle.dataset.dragging = 'true'
    }}
    onPointerMove={event => {
      const current = drag.current
      if (current?.id === event.pointerId) resize(heightAt(event, current))
    }}
    onPointerUp={event => {
      const current = drag.current
      if (current?.id !== event.pointerId) return
      drag.current = null
      delete event.currentTarget.dataset.dragging
      save(heightAt(event, current))
    }}
    onLostPointerCapture={event => {
      const current = drag.current
      if (current?.id !== event.pointerId) return
      drag.current = null
      delete event.currentTarget.dataset.dragging
      resize(current.start)
    }}
    onDoubleClick={() => save(SPLIT_DEFAULT)}
    onKeyDown={event => {
      let next: number
      switch (event.key) {
        case 'ArrowUp': next = value - 5; break
        case 'ArrowDown': next = value + 5; break
        case 'Home': next = SPLIT_MIN; break
        case 'End': next = SPLIT_MAX; break
        default: return
      }
      event.preventDefault()
      save(clampSplitHeight(next))
    }} />
}
