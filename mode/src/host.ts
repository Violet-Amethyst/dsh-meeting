/** Meeting bundle composition; DSH owns the carrier and meeting owns its services. */
import Asr from '../../packages/asr/asr/src/index.ts'
import Voiceprint from '../../packages/asr/voiceprint/src/index.ts'
import * as Xai from '../../packages/asr/asr-xai/src/index.ts'
import * as Assembly from '../../packages/asr/asr-assemblyai/src/index.ts'
import MeetingController from '../../packages/meeting-controller/src/index.ts'
import { installMeetingPersistence } from './persistence.ts'
import { installMeetingPwa } from './pwa.ts'
import { installMeetingWebLogin } from './web-login.ts'
export const name = 'dsh-meeting-mode'
export const inject = ['typert', 'sessionProjections', 'sessionPersistence']
export const Config = MeetingController.Config
export function apply(ctx, config) {
  installMeetingPersistence(ctx)
  installMeetingPwa(ctx)
  installMeetingWebLogin(ctx)
  ctx.plugin(Asr)
  ctx.plugin(Voiceprint)
  ctx.plugin(Xai)
  ctx.plugin(Assembly)
  ctx.plugin(MeetingController, config)
}
