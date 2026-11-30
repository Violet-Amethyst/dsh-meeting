import { useRef, useState } from 'react'
import { Button, Modal } from '@deepseek-ai/dsh-client-ui-primitives'
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots'
import type {} from './locales.ts'
import type { OpenSpeechSetup, SpeechServiceKind, SpeechServices } from './speech-services.ts'
import { cloudSpeechSetup, validCloudSpeechField } from '../../../asr/asr-cloud/src/catalog.ts'
import css from './meeting.module.css'

const CONSOLES: Readonly<Partial<Record<string, string>>> = {
  xai: 'https://console.x.ai/',
  assemblyai: 'https://www.assemblyai.com/dashboard',
}
const SINGLE_KEY = [{ id: 'apiKey', secret: true }] as const

type Locale = PropsLocale<'meeting'>
type SetupState = { kind: SpeechServiceKind; providerId?: string }

/** Offer registered providers for setup and select only those with a stored credential. */
export function SpeechServicePickers({ services, openSetup, disabled, t }: Locale & {
  services: SpeechServices; openSetup: OpenSpeechSetup; disabled?: boolean
}) {
  return <>
    {(['recognition', 'refine'] as const).map(kind => {
      const label = t(kind === 'recognition' ? 'provider' : 'refineProvider')
      const chosen = kind === 'recognition' ? services.recognitionId : services.refineId
      const providers = services.providers.filter(provider => kind !== 'refine' || provider.fileLabel !== undefined)
      const available = providers.filter(provider => services.states[provider.credentialRef]?.configured === true)
      const unconfigured = providers.filter(provider => services.states[provider.credentialRef]?.configured !== true)
      const providerLabel = (provider: typeof providers[number]) => kind === 'refine' ? provider.fileLabel : provider.label
      return <fieldset key={kind} className={css.group}>
        <legend className={css.legend}>{label}</legend>
        <select className={css.select} aria-label={label} value={chosen} disabled={disabled || services.loading || services.failed} onChange={event => {
          const value = event.currentTarget.value
          const provider = unconfigured.find(item => `setup:${item.id}` === value)
          if (provider !== undefined) openSetup(kind, provider.id)
          else if (available.some(item => item.id === value)) services.select(kind, value)
        }}>
          {chosen === '' && <option value="" disabled>{t(services.loading ? 'speechLoading' : 'keyMissing')}</option>}
          {available.map(provider => <option key={provider.id} value={provider.id}>{providerLabel(provider)}</option>)}
          {!services.loading && !services.failed && unconfigured.length > 0 && <optgroup label={t('speechSetupTitle')}>
            {unconfigured.map(provider => <option key={provider.id} value={`setup:${provider.id}`}>{providerLabel(provider)}</option>)}
          </optgroup>}
        </select>
        {chosen === '' && !services.loading && !services.failed && providers.length > 0 && <p className={css.serviceHint}>{t('speechSetupPickerHint')}</p>}
      </fieldset>
    })}
  </>
}

/** The password field belongs to the credential form and only submits to the credential service. */
export function SpeechSetup({ services, selection, close, t }: Locale & {
  services: SpeechServices; selection: SetupState; close: () => void
}) {
  const providers = services.providers.filter(item => selection.kind !== 'refine' || item.fileLabel !== undefined)
  const [id, setId] = useState(selection.providerId
    ?? providers.find(item => services.states[item.credentialRef]?.configured !== true)?.id ?? providers[0]?.id)
  const provider = providers.find(item => item.id === id) ?? providers[0]
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const [invalid, setInvalid] = useState(false)
  const submitting = useRef(false)
  const status = provider === undefined ? undefined : services.states[provider.credentialRef]
  const cloud = provider === undefined ? undefined : cloudSpeechSetup(provider.id)
  const fields = cloud?.fields ?? SINGLE_KEY
  const consoleUrl = provider === undefined ? undefined : cloud?.console ?? CONSOLES[provider.id]

  return <Modal open title={t('speechSetupTitle')} closeLabel={t('speechSetupClose')} onClose={() => { if (!submitting.current) close() }}>
    {services.loading ? <p role="status">{t('speechLoading')}</p> : services.failed ? <>
      <p role="alert">{t('speechLookupFailed')}</p>
      <Button type="button" variant="outline" onClick={services.retry}>{t('reconnect')}</Button>
    </> : provider === undefined ? <p>{t('speechUnavailable')}</p> :
      <form key={provider.id} className={css.speechForm} onSubmit={event => {
        event.preventDefault()
        if (submitting.current || status?.writable === false) return
        const form = event.currentTarget
        const data = new FormData(form)
        const values = fields.map(({ id }) => [id, String(data.get(id) ?? '').trim()] as const)
        if (values.some(([field, value]) => !validCloudSpeechField(provider.id, field, value))) {
          setInvalid(true)
          return
        }
        const key = values.length === 1 ? values[0]![1] : JSON.stringify(Object.fromEntries(values))
        submitting.current = true
        setBusy(true)
        setFailed(false)
        setInvalid(false)
        void services.save(provider, key, selection.kind).then(saved => {
          if (!saved) { setFailed(true); return }
          form.reset()
          close()
        }, () => { setFailed(true) }).finally(() => { submitting.current = false; setBusy(false) })
      }}>
        <label>{t('speechVendor')}
          <select className={css.select} value={provider.id} disabled={busy} onChange={event => {
            setFailed(false)
            setInvalid(false)
            setId(event.currentTarget.value)
          }}>
            {providers.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
        </label>
        {consoleUrl && <div>
          <a href={consoleUrl} target="_blank" rel="noopener noreferrer">{t('speechVendorConsole', { provider: provider.label })}</a>
          <p className={css.serviceHint}>{t(cloud ? 'speechCloudSteps' : 'speechVendorSteps')}</p>
          {cloud && 'activate' in cloud && <div className={css.actions}>
            <a href={cloud.activate} target="_blank" rel="noopener noreferrer">{t('speechActivate')}</a>
            {'account' in cloud && <a href={cloud.account} target="_blank" rel="noopener noreferrer">{t('speechAccountAppId')}</a>}
          </div>}
        </div>}
        {fields.map(field => <label key={field.id}>{'label' in field ? field.label : t('speechKeyLabel')}
          <input name={field.id} className={css.input} type={field.secret ? 'password' : 'text'} autoComplete="off"
            spellCheck={false} placeholder={cloud ? undefined : t('keyPlaceholder', { ref: provider.credentialRef })}
            disabled={busy || status?.writable === false} required />
        </label>)}
        {status?.writable === false ? <p className={css.serviceHint}>{t('speechKeyReadOnly')}</p>
          : status?.configured && <p className={css.serviceHint}>{t('keyConfigured')}</p>}
        {failed && <p className={css.error} role="alert">{t('speechSaveFailed')}</p>}
        {invalid && <p className={css.error} role="alert">{t('speechFieldsInvalid')}</p>}
        <Button type="submit" variant="primary" disabled={busy || status?.writable === false}>{t(busy ? 'speechSaving' : 'speechSave')}</Button>
      </form>}
  </Modal>
}
