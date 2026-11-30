/** Independent auxiliary model and reasoning controls; Chat selection is untouched. */
import { useState } from 'react'
import type { ModelCatalog } from '@deepseek-ai/dsh-api-session-controller/types'
import type { AssistantModelSelection, AssistantSnapshot } from '@deepseek-ai/dsh-api-meeting-controller/types'
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots'
import type { MenuEntry } from '@deepseek-ai/dsh-client-ui-primitives'
import { INSTANT_FLASH_LABEL, INSTANT_FLASH_MODEL } from '../../../meeting-controller/src/assistant-data.ts'
import { AssistDropdown } from './AssistDropdown.tsx'

/** @param props - assistant preference, provider catalog and selection command. @returns independent model controls. */
export function AssistModelSelect({ assistant, catalog, select, t }: PropsLocale<'meeting'> & {
  assistant: AssistantSnapshot
  catalog: ModelCatalog | null
  select: (selection: AssistantModelSelection | null) => Promise<void>
}) {
  const [busy, setBusy] = useState(false)
  const choices = catalog?.groups.flatMap(group => group.models.map(model => ({
    key: JSON.stringify([group.id, model.id]), group, model,
  }))) ?? []
  const selected = assistant.model ?? assistant.defaultModel
  const current = choices.find(choice => choice.group.id === selected?.provider && choice.model.id === selected.model)
  const defaultChoice = choices.find(choice => choice.group.id === assistant.defaultModel?.provider
    && choice.model.id === assistant.defaultModel.model)
  const defaultModelId = assistant.defaultModel?.model
  const builtInDefault = assistant.mode === 'instant' ? INSTANT_FLASH_LABEL : t('assistModelChat')
  const defaultLabel = defaultChoice?.model.name ?? (defaultModelId === INSTANT_FLASH_MODEL ? INSTANT_FLASH_LABEL : defaultModelId) ?? builtInDefault
  const reasoning = current?.model.reasoning
  const modelItems: MenuEntry[] = [{ id: '', label: t('assistModelDefault', { model: defaultLabel }) }]
  for (const group of catalog?.groups ?? []) {
    modelItems.push({ type: 'label', id: `${group.id}-label`, text: group.name })
    for (const model of group.models) modelItems.push({ id: JSON.stringify([group.id, model.id]), label: model.name })
  }
  if (assistant.model && !current) modelItems.push({
    id: JSON.stringify([assistant.model.provider, assistant.model.model]), label: assistant.model.model,
  })
  const modelValue = !catalog ? t('assistModelLoading') : assistant.model
    ? current?.model.name ?? assistant.model.model : t('assistModelDefault', { model: defaultLabel })
  const change = (selection: AssistantModelSelection | null): void => {
    setBusy(true)
    void select(selection).finally(() => { setBusy(false) })
  }
  return <>
    <AssistDropdown label={t('assistModel')} value={modelValue}
      selectedId={assistant.model ? JSON.stringify([assistant.model.provider, assistant.model.model]) : ''}
      items={modelItems} disabled={busy || !catalog} onSelect={(id) => {
        if (id === '') { change(null); return }
        const choice = choices.find(item => item.key === id)
        if (choice) change({ provider: choice.group.id, model: choice.model.id })
      }} />
    {reasoning && selected && <AssistDropdown label={t('assistReasoning')}
      value={reasoning.efforts.find(effort => effort.id === (selected.reasoningEffort ?? reasoning.defaultEffort))?.name
        ?? t('assistProviderDefault')}
      selectedId={selected.reasoningEffort ?? reasoning.defaultEffort ?? ''} disabled={busy}
      items={[...!reasoning.defaultEffort ? [{ id: '', label: t('assistProviderDefault') }] : [],
        ...reasoning.efforts.map(effort => ({ id: effort.id, label: effort.name }))]}
      onSelect={(id) => { change({ provider: selected.provider, model: selected.model,
        ...id === '' ? {} : { reasoningEffort: id } }) }} />}
  </>
}
