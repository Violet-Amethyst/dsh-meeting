// https://www.assemblyai.com/blog/universal-3-6-pro-realtime-supported-languages
const pro36 = 'af ar yue ca da nl en et fi fr gl de he hi it ja ko zh mr no nn fa pt ro ru es sv tr ur vi xh zu'.split(' ')
const pro35 = pro36.filter(code => !'af yue et gl ko mr nn fa ro ru ur xh zu'.split(' ').includes(code))
const six = ['en', 'es', 'de', 'fr', 'pt', 'it']
const multilingual = new Map<string, readonly string[]>([
  ['universal-3-6-pro', pro36],
  ['universal-3-5-pro', pro35],
  ['assemblyai-stt-3-7-realtime', pro36],
  ['assemblyai-stt-3-7-realtime-agent', pro36],
  ['u3-rt-pro', six],
  ['universal-streaming-multilingual', []],
  ['universal-streaming-english', ['en']],
  ['whisper-rt', []],
])

export function assemblyLiveLanguages(model: string): readonly string[] {
  const codes = multilingual.get(model)
  return codes === undefined ? [] : ['auto', ...codes]
}

// File calibration uses speaker labels. Include only documented codes across the selected models.
// https://www.assemblyai.com/docs/pre-recorded-audio/set-language-manually
const file = new Map<string, readonly string[]>([
  ['universal-3-6-pro', ['en', 'es', 'fr', 'de', 'pt', 'it', 'ja', 'zh']],
  ['universal-3-5-pro', ['en', 'es', 'fr', 'de', 'pt', 'it', 'ja', 'zh']],
  ['assemblyai-stt-3-7', pro36],
  ['universal-3-pro', six],
  ['universal-2', ['en', 'es', 'fr', 'de', 'it', 'pt', 'nl', 'hi', 'ja', 'zh', 'fi', 'ko', 'pl', 'ru', 'tr', 'uk', 'vi']],
])

export function assemblyFileLanguages(models: readonly string[]): readonly string[] {
  const supported = models.flatMap(model => file.get(model) ?? [])
  return supported.length ? ['auto', ...new Set(supported)] : []
}
