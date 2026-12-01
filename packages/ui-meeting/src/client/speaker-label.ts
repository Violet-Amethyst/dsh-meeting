import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots'
import type {} from './locales.ts'

/** Localize speaker IDs assigned by diarization while keeping supplied names. */
export function speakerLabel(speaker: string, t: PropsLocale<'meeting'>['t']): string {
  if (speaker === 'me') return t('me')
  const number = /^S(\d+)$/.exec(speaker)?.[1]
  if (number !== undefined) return t('speakerNumber', { number })
  return speaker && speaker !== 'unknown' ? speaker : t('assistUnknown')
}
