/** Language choices used by existing providers and older Hosts that do not declare capabilities. */
export const BASIC_SPEECH_LANGUAGES: readonly string[] = ['en', 'zh']
export const AUTOMATIC_SPEECH_LANGUAGE = 'auto'

/** A persisted language choice uses a standard language tag or the automatic option. */
export function isSpeechLanguage(value: unknown): value is string {
  return typeof value === 'string' && /^(?:auto|[a-z]{2,3}(?:-[a-zA-Z0-9]{2,8})*)$/u.test(value) && value.length <= 32
}

/** Keep an explicit preference when the current provider supports it. */
export function chooseSpeechLanguage(supported: readonly string[], preference?: string, fallback?: string): string | undefined {
  return [preference, fallback, 'auto', ...supported].find(
    code => code !== undefined && supported.includes(code),
  )
}
