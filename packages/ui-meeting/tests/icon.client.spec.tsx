// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { MeetingIcon } from '../src/client/MeetingIcon.tsx'

afterEach(cleanup)

it('renders a sized, decorative glyph', () => {
  const { container } = render(<MeetingIcon size={30} className="glyph" />)
  const svg = container.querySelector('svg')
  expect(svg?.getAttribute('width')).toBe('30')
  expect(svg?.getAttribute('aria-hidden')).toBe('true')
  expect(svg?.classList.contains('glyph')).toBe(true)
  cleanup()
  expect(render(<MeetingIcon />).container.querySelector('svg')?.getAttribute('width')).toBe('22')
})
