import { useState } from 'react'
import type { Flat } from '../../shared/types'
import { usePlanner } from './page'
import { Field, FormDialog } from './parts'
import { useSave } from './useSave'
import { formatDate } from './weekDates'
import type { Cell } from './WeekTable'

type Props = { cell: Cell; flats: Flat[]; onClose: () => void; onSaved: () => Promise<void> }

export function PresenceDialog({ cell, flats, onClose, onSaved }: Props) {
  const api = usePlanner()
  const save = useSave()
  const stored = cell.presence
  // A flat that no longer exists counts as no entry.
  const storedFlatId = flats.some((flat) => flat.id === stored?.flatId) ? stored?.flatId : undefined
  const [flatId, setFlatId] = useState(storedFlatId ?? '')

  function write() {
    if (!flatId) return api.deletePresence(cell.date, cell.person.id)
    // The trip and the origin belong to the stored flat.
    const sameFlat = stored?.flatId === flatId ? stored : undefined
    return api.setPresence(cell.date, cell.person.id, {
      flatId,
      tripId: sameFlat?.tripId,
      travelOriginFlatId: sameFlat?.travelOriginFlatId,
    })
  }

  async function submit() {
    if (!flatId && !stored) return onClose()
    const saved = await save.run(async () => {
      await write()
      await onSaved()
    })
    if (saved) onClose()
  }

  return (
    <FormDialog
      title="Anwesenheit setzen"
      subtitle={`${cell.person.name} · ${formatDate(cell.date)}`}
      save={save}
      onClose={onClose}
      onSubmit={() => void submit()}
      extra={
        storedFlatId && (
          <a className="ui-btn ui-btn--ghost" href={`tag?date=${cell.date}&flatId=${encodeURIComponent(storedFlatId)}`}>
            Tag öffnen
          </a>
        )
      }
    >
      <Field label="Wohnung">
        <select value={flatId} onChange={(event) => setFlatId(event.target.value)}>
          <option value="">— Kein Eintrag —</option>
          {flats.map((flat) => (
            <option key={flat.id} value={flat.id}>
              {flat.name}
            </option>
          ))}
        </select>
      </Field>
    </FormDialog>
  )
}
