/** Microphone-with-waves glyph for the guide entry and tab chip. */
import type { ReactNode } from 'react'

/**
 * @param props - pixel size and class name.
 * @returns the glyph.
 */
export function MeetingIcon({ size = 22, className }: { size?: number | undefined; className?: string | undefined }): ReactNode {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <rect x="9" y="3" width="6" height="11" rx="3" />
    <path d="M5 11a7 7 0 0 0 14 0M12 18v3M8 21h8" />
    <path d="M2.5 8v6M21.5 8v6" opacity="0.5" />
  </svg>
}
