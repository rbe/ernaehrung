import { useState } from 'react'
import { ColourChoice } from './ColourChoice'
import { PERSON_COLOURS } from './labels'
import { usePlanner } from './page'
import { ActionBtn, Field, SaveProblem } from './parts'
import { useSave } from './useSave'

export function PersonAddForm({ onAdded }: { onAdded: () => Promise<void> }) {
  const api = usePlanner()
  const save = useSave()
  const [name, setName] = useState('')
  const [colour, setColour] = useState(PERSON_COLOURS[0].hex)

  async function add() {
    if (!name.trim()) return
    await save.run(async () => {
      await api.createPerson({ name: name.trim(), color: colour })
      setName('')
      await onAdded()
    })
  }

  return (
    <form
      className="ernaehrung-planer-stack"
      onSubmit={(event) => {
        event.preventDefault()
        void add()
      }}
    >
      <Field label="Neue Person">
        <input value={name} onChange={(event) => setName(event.target.value)} maxLength={200} />
      </Field>
      <ColourChoice legend="Farbe für die neue Person" value={colour} onPick={setColour} />
      <SaveProblem save={save} />
      <div>
        <ActionBtn type="submit" busy={save.pending} idle={!name.trim()}>
          {save.pending ? 'Speichern …' : 'Person hinzufügen'}
        </ActionBtn>
      </div>
    </form>
  )
}
