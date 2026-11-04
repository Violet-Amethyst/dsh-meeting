/** Snapshot fixture: a scripted ASR provider plus one meeting recorded before the agent's first turn. */
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-agent'
import type {} from '@deepseek-ai/dsh-api-meeting-controller'
import { AsrSegmentQueue, asrProviderId, type AsrOpenRequest, type AsrSegment, type AsrStream } from '@deepseek-ai/dsh-asr'

export const name = 'snapshot-meeting'
export const inject = ['asr', 'meetingController']

const PROVIDER = asrProviderId('snapshot')

/** The microphone channel: the user's own lines, no speaker labels. */
const MIC: readonly AsrSegment[] = [
  { text: 'Morning everyone, let us lock the launch date today.', startMs: 1_200, endMs: 4_100, final: true },
  { text: 'I can have the release notes ready by Thursday.', startMs: 22_500, endMs: 25_300, final: true },
]

/** The shared-audio channel: two diarized participants. */
const OTHERS: readonly AsrSegment[] = [
  { text: 'Engineering is green for the fourteenth.', speaker: '0', startMs: 6_000, endMs: 8_900, final: true },
  { text: 'Marketing needs the notes two days earlier.', speaker: '1', startMs: 11_400, endMs: 14_000, final: true },
  { text: 'Then Thursday works, we ship on the fourteenth.', speaker: '0', startMs: 27_000, endMs: 30_200, final: true },
]

function scripted(segments: readonly AsrSegment[]): AsrStream {
  const queue = new AsrSegmentQueue()
  for (const segment of segments) queue.push(segment)
  return {
    write: () => {},
    end: () => { queue.finish(); return Promise.resolve() },
    get segments(): AsyncIterable<AsrSegment> { return queue },
  }
}

/**
 * Register the scripted provider and record one complete meeting as soon as the agent exists, so the
 * agent's first request already carries the transcript context.
 * @param ctx - plugin context carrying the ASR registry and the meeting controller.
 */
export function apply(ctx: Context): void {
  ctx.asr.register({
    id: PROVIDER,
    label: 'Snapshot ASR',
    credentialRef: 'SNAPSHOT_ASR_KEY',
    open: (request: AsrOpenRequest) => Promise.resolve(scripted(request.diarize ? OTHERS : MIC)),
  })
  ctx.on('agent/created', async ({ agent, signal }) => {
    const info = await ctx.meetingController.start(
      agent,
      { provider: PROVIDER, language: 'en', sources: { mic: true, others: true } },
      signal ?? new AbortController().signal,
    )
    await ctx.meetingController.stop(agent, info.id)
    return undefined
  })
}
