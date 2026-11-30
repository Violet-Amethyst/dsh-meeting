/** Injected faces the meeting tab and view read. */
import type { MeetingView, MeetingViewState } from '@deepseek-ai/dsh-api-meeting-controller/client'
import type { HostObservable } from '@deepseek-ai/dsh-client-ui-slots'
import type { CaptureBrowser } from './audio-capture.ts'
import type { MeetingSnapshot } from './meeting-contract.ts'
import type { OpenSpeechSetup, SpeechServices } from './speech-services.ts'

/** What the credentials domain reports for one reference. */
export interface CredentialState {
  readonly configured: boolean
  readonly writable: boolean
}

/** Host credential operations the tab uses to store provider keys; values travel one way. */
export interface MeetingCredentials {
  /** @param ref - environment-variable name. @returns whether a value exists and can be written. */
  describe(ref: string): Promise<CredentialState | undefined>
  /** @param ref - environment-variable name. @param value - the key. @returns an error message, or undefined on success. */
  store(ref: string, value: string): Promise<string | undefined>
}

/** The Session's meeting model plus browser media and credential access. */
export interface MeetingTabInjected {
  readonly view: MeetingView
  readonly hooks: { readonly meetingState: HostObservable<MeetingViewState> }
  /** Resolve the page's media services; throws `CaptureError('unavailable')` outside a capable page. */
  readonly browser: () => CaptureBrowser
  readonly speechServices: SpeechServices
  readonly openSpeechSetup: OpenSpeechSetup
}

/** The durable transcript target and the live meeting state for the transcript view. */
export interface MeetingViewInjected {
  readonly hooks: {
    readonly transcript: HostObservable<MeetingSnapshot>
    readonly meetingState: HostObservable<MeetingViewState>
  }
}
