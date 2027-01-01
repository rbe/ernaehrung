import { useState } from 'react'
import type { Flat } from '../../shared/types'
import { useTexts } from '../language'
import { COMMON } from './common.texts'
import { FLAT_TEXTS } from './flats.texts'
import { LABELS } from './labels'
import { usePlanner } from './page'
import { Field, FormDialog } from './parts'

export type FlatDraft = Pick<Flat, 'name' | 'type' | 'isPrimary'> & { id?: string; address?: string; notes?: string }

type Props = { flat: FlatDraft; onClose: () => void; onSaved: () => Promise<void> }

/** Creates a flat, or changes the flat with the id of the draft. */
export function FlatDialog({ flat, onClose, onSaved }: Props) {
  const api = usePlanner()
  const texts = useTexts(FLAT_TEXTS)
  const common = useTexts(COMMON)
  const labels = useTexts(LABELS)
  const [draft, setDraft] = useState(flat)
  const change = (patch: Partial<FlatDraft>) => setDraft((before) => ({ ...before, ...patch }))

  const fields = {
    name: draft.name.trim(),
    type: draft.type,
    isPrimary: draft.isPrimary,
    address: draft.address ?? '',
    notes: draft.notes ?? '',
  }

  return (
    <FormDialog
      title={flat.id ? texts.editFlat : texts.newFlat}
      value={fields.name ? fields : null}
      invalid={common.nameMissing}
      write={(changed) => (flat.id ? api.updateFlat(flat.id, changed) : api.createFlat(changed))}
      onSaved={onSaved}
      onClose={onClose}
      createLabel={flat.id ? undefined : common.create}
    >
      <Field label={texts.name}>
        <input value={draft.name} onChange={(event) => change({ name: event.target.value })} maxLength={200} required />
      </Field>
      <Field label={texts.address}>
        <input
          value={draft.address ?? ''}
          onChange={(event) => change({ address: event.target.value })}
          maxLength={500}
        />
      </Field>
      <Field label={texts.type}>
        <select value={draft.type} onChange={(event) => change({ type: event.target.value as Flat['type'] })}>
          <option value="home">{labels.flatType.home}</option>
          <option value="travel">{labels.flatType.travel}</option>
        </select>
      </Field>
      <label>
        <input
          type="checkbox"
          checked={draft.isPrimary}
          onChange={(event) => change({ isPrimary: event.target.checked })}
        />{' '}
        {texts.primaryFlat}
      </label>
      <Field label={texts.notes}>
        <textarea
          rows={2}
          value={draft.notes ?? ''}
          onChange={(event) => change({ notes: event.target.value })}
          maxLength={5000}
        />
      </Field>
    </FormDialog>
  )
}
