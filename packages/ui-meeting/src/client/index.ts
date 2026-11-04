/**
 * Browser meeting plugin: the dictionaries and the Definitions that fold
 * `meeting/*` events into the meeting conversation view. It contributes no
 * slots to the ordinary workspace; the meeting shell mounts its own views.
 */
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-api-meeting-controller/client'
import type {} from '@deepseek-ai/dsh-api-remotes/client'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type {} from '@deepseek-ai/dsh-client-ui-conversation/client'
import { en, NS, zh } from './locales.ts'
import { registerMeetingConversation } from './meeting-definitions.ts'

export type { MeetingSnapshot, MeetingTranscript, MeetingTranscriptSegment } from './meeting-contract.ts'
export type { CaptureSource, AudioCapture, CaptureBrowser, InputDevice } from './audio-capture.ts'

/** Required services: locale, conversation registries, meetings, and the credentials Remote. */
export const inject = ['locale', 'uiConversation', 'meetings', 'remote', 'remote.credentials', 'remote.session']

/**
 * Register the meeting dictionaries and conversation Definitions.
 * @param ctx - client root Context.
 */
export function apply(ctx: Context): void {
  ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'ui-meeting: dictionaries')
  registerMeetingConversation(ctx)
}
