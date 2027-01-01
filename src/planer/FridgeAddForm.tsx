import { useId, useRef, useState } from 'react'
import type { Flat } from '../../shared/types'
import { useTexts } from '../language'
import { COMMON } from './common.texts'
import { FRIDGE_TEXTS } from './fridge.texts'
import { FridgeFields } from './FridgeFields'
import { EMPTY_DRAFT, inputOf, isInFridge } from './fridgeItems'
import { usePlanner } from './page'
import { ActionBtn, Field, SaveProblem } from './parts'
import { useSave } from './useSave'

type Props = { flat: Flat; onAdded: () => Promise<void> }

export function FridgeAddForm({ flat, onAdded }: Props) {
  const api = usePlanner()
  const save = useSave()
  const texts = useTexts(FRIDGE_TEXTS)
  const common = useTexts(COMMON)
  const nameInput = useRef<HTMLInputElement>(null)
  const problemId = useId()
  const [name, setName] = useState('')
  const [draft, setDraft] = useState(EMPTY_DRAFT)
  // The refused name, or '' when nothing is refused.
  const [refused, setRefused] = useState('')

  async function add() {
    const ingredient = name.trim()
    if (!ingredient) return
    if (isInFridge(flat.fridgeContents, ingredient)) {
      setRefused(ingredient)
      nameInput.current?.focus()
      return
    }
    await save.run(async () => {
      await api.setFridgeItem(flat.id, ingredient, inputOf(draft))
      setName('')
      setDraft(EMPTY_DRAFT)
      nameInput.current?.focus()
      await onAdded()
    })
  }

  return (
    <form
      aria-label={texts.addTo(flat.name)}
      className="ernaehrung-planer-stack"
      onSubmit={(event) => {
        event.preventDefault()
        void add()
      }}
    >
      <Field label={texts.ingredient}>
        <input
          ref={nameInput}
          value={name}
          onChange={(event) => {
            setName(event.target.value)
            setRefused('')
          }}
          maxLength={200}
          aria-invalid={refused !== '' || undefined}
          aria-describedby={refused ? problemId : undefined}
        />
      </Field>
      {refused && (
        <p id={problemId} className="ernaehrung-planer-problem" role="alert">
          {texts.alreadyThere(refused)}
        </p>
      )}
      <FridgeFields draft={draft} onChange={setDraft} />
      <SaveProblem save={save} />
      <div>
        <ActionBtn type="submit" busy={save.pending} idle={!name.trim()}>
          {save.pending ? common.saving : texts.add}
        </ActionBtn>
      </div>
    </form>
  )
}
