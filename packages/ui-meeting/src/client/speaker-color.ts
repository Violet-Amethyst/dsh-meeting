import css from './meeting.module.css'

const palette = [css.speaker1, css.speaker2, css.speaker3, css.speaker4]

/** Use the same color for a speaker in the transcript and Assist timeline. */
export function speakerColorClass(speaker: string) {
  if (speaker === 'me') return css.speakerMe
  const number = Number.parseInt(speaker.replace(/^S/u, ''), 10)
  const index = Number.isFinite(number) && number > 0 ? number - 1 : 0
  return palette[index % palette.length]
}
