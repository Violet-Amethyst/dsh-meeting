/** Recognition and re-transcription preferences for this browser. */

const PROVIDER_KEY = 'dsh-meeting:provider'
const REFINE_PROVIDER_KEY = 'dsh-meeting:refine-provider'

function read(key: string): string {
  try { return globalThis.localStorage?.getItem(key) ?? '' }
  catch { return '' /* Storage can be blocked; the Host default applies. */ }
}

function write(key: string, value: string): void {
  try { globalThis.localStorage?.setItem(key, value) }
  catch { /* Storage can be blocked; the choice still applies to this page. */ }
}

/** @returns the re-transcription provider last chosen in this browser, or an empty string. */
export function rememberedRefineProvider(): string {
  return read(REFINE_PROVIDER_KEY)
}

/** @returns the recognition provider last chosen in this browser; without one, the vendor last chosen for re-transcription. */
export function rememberedProvider(): string {
  return read(PROVIDER_KEY) || rememberedRefineProvider()
}

/** @param id - the chosen re-transcription provider. */
export function rememberRefineProvider(id: string): void {
  write(REFINE_PROVIDER_KEY, id)
}

/** @param id - the chosen recognition provider. */
export function rememberProvider(id: string): void {
  write(PROVIDER_KEY, id)
}

/**
 * @param providers - the providers with a configured key for this service.
 * @param preferred - saved and default ids in preference order.
 * @returns an available provider id, or an empty selection.
 */
export function configuredSpeechProvider(providers: readonly {id: string}[], preferred: readonly (string | undefined)[]): string {
  return preferred.find(id => providers.some(provider => provider.id === id)) ?? providers[0]?.id ?? ''
}
