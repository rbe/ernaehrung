import { useState } from 'react'
import { useTexts } from '../language'
import { ColourChoice } from './ColourChoice'
import { COMMON } from './common.texts'
import { PERSON_COLOURS } from './labels'
import { usePlanner } from './page'
import { ActionBtn, Field, SaveProblem } from './parts'
import { PERSON_TEXTS } from './persons.texts'
import { useSave } from './useSave'

export function PersonAddForm({ onAdded }: { onAdded: () => Promise<void> }) {
  const api = usePlanner()
  const save = useSave()
  const texts = useTexts(PERSON_TEXTS)
  const common = useTexts(COMMON)
  const [name, setName] = useState('')
  const [colour, setColour] = useState<string>(PERSON_COLOURS[0].hex)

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
      <Field label={texts.newPerson}>
        <input value={name} onChange={(event) => setName(event.target.value)} maxLength={200} />
      </Field>
      <ColourChoice legend={texts.colourForNew} value={colour} onPick={setColour} />
      <SaveProblem save={save} />
      <div>
        <ActionBtn type="submit" busy={save.pending} idle={!name.trim()}>
          {save.pending ? common.saving : texts.add}
        </ActionBtn>
      </div>
    </form>
  )
}
