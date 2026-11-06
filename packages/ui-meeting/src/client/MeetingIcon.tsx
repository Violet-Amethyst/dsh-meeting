/** Microphone glyph for the guide entry, the sidebar entry and tab chip: DSH's own outline icon, so it matches the other sidebar entries. */
import type { ReactNode } from 'react'
import { IconMicrophoneOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives'

/**
 * @param props - pixel size and class name; the glyph is drawn on a 16px grid and scales to `size`.
 * @returns the glyph.
 */
export function MeetingIcon({ size = 20, className }: { size?: number | undefined; className?: string | undefined }): ReactNode {
  return <IconMicrophoneOutlineRegular size={size} className={className} />
}
