import { useState } from 'react'
import type { OwnWord } from '../../shared/types'
import { useTexts } from '../language'
import { FoodGroupChoice } from './FoodGroupChoice'
import { usePlanner } from './page'
import { Field, FormDialog } from './parts'
import { useSave } from './useSave'
import { WORD_TEXTS } from './words.texts'

type Props = {
  /** An empty name lets the person type it. */
  word: OwnWord
  onClose: () => void
  onSaved: () => Promise<void>
}

/** The food groups of one ingredient name. */
export function WordDialog({ word, onClose, onSaved }: Props) {
  const api = usePlanner()
  const save = useSave()
  const texts = useTexts(WORD_TEXTS)
  const [name, setName] = useState(word.name)
  const [groups, setGroups] = useState(word.categories)

  async function submit() {
    const saved = await save.run(async () => {
      await api.setWord(name.trim(), groups)
      await onSaved()
    })
    if (saved) onClose()
  }

  return (
    <FormDialog
      title={word.name || texts.add}
      save={save}
      submitDisabled={!name.trim() || groups.length === 0}
      onClose={onClose}
      onSubmit={() => void submit()}
    >
      {word.name === '' && (
        <Field label={texts.name}>
          <input value={name} onChange={(event) => setName(event.target.value)} maxLength={200} required />
        </Field>
      )}
      <FoodGroupChoice legend={texts.groups} chosen={groups} onChange={setGroups} />
    </FormDialog>
  )
}
