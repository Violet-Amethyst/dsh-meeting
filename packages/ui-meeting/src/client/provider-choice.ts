/** Recognition and re-transcription service choice: one vendor by default, with the second selector as an explicit override. */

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

/**
 * The re-transcription provider after recognition switches vendor.
 * @param provider - the newly chosen recognition provider.
 * @param fileProviderIds - providers that can re-transcribe a whole recording.
 * @param current - the re-transcription provider chosen so far.
 * @returns the same vendor when it re-transcribes files, otherwise `current`.
 */
export function refineProviderFor(provider: string, fileProviderIds: readonly string[], current: string): string {
  return fileProviderIds.includes(provider) ? provider : current
}

/**
 * Remember a recognition choice and the re-transcription provider that follows it.
 * @param provider - the chosen recognition provider.
 * @param refine - the re-transcription provider from {@link refineProviderFor}.
 */
export function rememberProviders(provider: string, refine: string): void {
  write(PROVIDER_KEY, provider)
  if (refine !== '') write(REFINE_PROVIDER_KEY, refine)
}
