import { useEffect, useState } from 'react'
import type { MeetingEnvironment } from '@deepseek-ai/dsh-api-meeting-controller/types'
import type { CredentialState, MeetingCredentials } from './face.ts'
import { configuredSpeechProvider, rememberProvider, rememberRefineProvider, rememberedProvider, rememberedRefineProvider } from './provider-choice.ts'

export type SpeechProvider = MeetingEnvironment['providers'][number]
export type SpeechServiceKind = 'recognition' | 'refine'
export type OpenSpeechSetup = (kind?: SpeechServiceKind, providerId?: string) => void

const NO_PROVIDERS: readonly SpeechProvider[] = []

/** Provider choices are shared by both meeting controls and actions on saved recordings. */
export function useSpeechServices(loadEnvironment: () => Promise<MeetingEnvironment>, credentials: MeetingCredentials, enabled: boolean) {
  const [lookup, setLookup] = useState<{ environment: MeetingEnvironment; states: Record<string, CredentialState | undefined> } | 'failed'>()
  const [attempt, retryLookup] = useState(0)
  const [recognition, setRecognition] = useState(rememberedProvider)
  const [refine, setRefine] = useState(rememberedRefineProvider)

  useEffect(() => {
    if (!enabled) return
    let active = true
    void loadEnvironment().then(async environment => {
      const refs = [...new Set(environment.providers.map(provider => provider.credentialRef))]
      const entries = await Promise.all(refs.map(async ref => [ref, await credentials.describe(ref)] as const))
      if (active) setLookup({ environment, states: Object.fromEntries(entries) })
    }).catch(() => { if (active) setLookup('failed') })
    return () => { active = false }
  }, [enabled, loadEnvironment, credentials, attempt])

  const current = lookup === 'failed' ? undefined : lookup
  const environment = current?.environment
  const providers = environment?.providers ?? NO_PROVIDERS
  const states = current?.states ?? {}
  const configured = providers.filter(provider => states[provider.credentialRef]?.configured === true)
  const configuredRefine = configured.filter(provider => provider.fileLabel !== undefined)
  const recognitionId = configuredSpeechProvider(configured, [recognition, environment?.defaultProvider])
  const refineId = configuredSpeechProvider(configuredRefine, [refine, environment?.refineProvider, recognitionId])

  function select(kind: SpeechServiceKind, id: string) {
    if (kind === 'refine') {
      setRefine(id)
      rememberRefineProvider(id)
    } else {
      setRecognition(id)
      rememberProvider(id)
    }
  }

  async function save(provider: SpeechProvider, key: string, kind: SpeechServiceKind): Promise<boolean> {
    if (await credentials.store(provider.credentialRef, key) !== undefined) return false
    setLookup(prior => prior !== undefined && prior !== 'failed'
      ? { ...prior, states: { ...prior.states, [provider.credentialRef]: { configured: true, writable: true } } }
      : prior)
    select(kind, provider.id)
    return true
  }

  return {
    providers, states, recognitionId, refineId, select, save,
    loading: lookup === undefined,
    failed: lookup === 'failed',
    retry: () => { setLookup(undefined); retryLookup(value => value + 1) },
  }
}

export type SpeechServices = ReturnType<typeof useSpeechServices>
