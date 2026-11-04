/** The Background Note panel opens beside its orb, toward the larger free area. */
import { describe, expect, it } from 'vitest'
import { notePlacement } from '../src/client/AssistantNote.tsx'

const viewport = { width: 1200, height: 800 }

describe('notePlacement', () => {
  it('opens left and down from the default right-edge orb', () => {
    expect(notePlacement({ x: 0, y: 160 }, viewport)).toEqual({ side: 'left', vertical: 'down' })
  })

  it('opens right from an orb dragged to the left half', () => {
    expect(notePlacement({ x: 100, y: 160 }, viewport)).toEqual({ side: 'right', vertical: 'down' })
  })

  it('opens upward from an orb dragged to the lower half', () => {
    expect(notePlacement({ x: 100, y: 700 }, viewport)).toEqual({ side: 'right', vertical: 'up' })
    expect(notePlacement({ x: 1000, y: 700 }, viewport)).toEqual({ side: 'left', vertical: 'up' })
  })
})
