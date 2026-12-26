import { useState } from 'react'
import type { Flat } from '../../shared/types'
import { FLAT_TYPE_LABEL } from './labels'
import { usePlanner } from './page'
import { Field, FormDialog } from './parts'
import { useSave } from './useSave'

export type FlatDraft = Pick<Flat, 'name' | 'type' | 'isPrimary'> & { id?: string; address?: string; notes?: string }

type Props = { flat: FlatDraft; onClose: () => void; onSaved: () => Promise<void> }

/** Creates a flat, or changes the flat with the id of the draft. */
export function FlatDialog({ flat, onClose, onSaved }: Props) {
  const api = usePlanner()
  const save = useSave()
  const [draft, setDraft] = useState(flat)
  const change = (patch: Partial<FlatDraft>) => setDraft((before) => ({ ...before, ...patch }))

  async function submit() {
    const fields = {
      name: draft.name.trim(),
      type: draft.type,
      isPrimary: draft.isPrimary,
      address: draft.address ?? '',
      notes: draft.notes ?? '',
    }
    const saved = await save.run(async () => {
      await (flat.id ? api.updateFlat(flat.id, fields) : api.createFlat(fields))
      await onSaved()
    })
    if (saved) onClose()
  }

  return (
    <FormDialog
      title={flat.id ? 'Wohnung bearbeiten' : 'Neue Wohnung'}
      save={save}
      submitDisabled={!draft.name.trim()}
      onClose={onClose}
      onSubmit={() => void submit()}
    >
      <Field label="Name">
        <input value={draft.name} onChange={(event) => change({ name: event.target.value })} maxLength={200} required />
      </Field>
      <Field label="Adresse (optional)">
        <input
          value={draft.address ?? ''}
          onChange={(event) => change({ address: event.target.value })}
          maxLength={500}
        />
      </Field>
      <Field label="Typ">
        <select value={draft.type} onChange={(event) => change({ type: event.target.value as Flat['type'] })}>
          <option value="home">{FLAT_TYPE_LABEL.home}</option>
          <option value="travel">{FLAT_TYPE_LABEL.travel}</option>
        </select>
      </Field>
      <label>
        <input
          type="checkbox"
          checked={draft.isPrimary}
          onChange={(event) => change({ isPrimary: event.target.checked })}
        />{' '}
        Primäre Wohnung
      </label>
      <Field label="Notizen (optional)">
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
