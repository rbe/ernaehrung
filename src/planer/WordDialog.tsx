import { useState } from 'react'
import type { OwnWord } from '../../shared/types'
import { useTexts } from '../language'
import { FoodGroupChoice } from './FoodGroupChoice'
import { usePlanner } from './page'
import { Field, FormDialog } from './parts'
import { WORD_TEXTS } from './words.texts'

type Props = {
  /** The name has no stored groups yet, so that a button stores them. */
  isNew: boolean
  /** An empty name lets the person type it. */
  word: OwnWord
  onClose: () => void
  onSaved: () => Promise<void>
}

/** The food groups of one ingredient name. */
export function WordDialog({ isNew, word, onClose, onSaved }: Props) {
  const api = usePlanner()
  const texts = useTexts(WORD_TEXTS)
  const [name, setName] = useState(word.name)
  const [groups, setGroups] = useState(word.categories)

  const named = name.trim()

  return (
    <FormDialog
      title={word.name || texts.add}
      value={named && groups.length > 0 ? { name: named, groups } : null}
      write={(changed) => api.setWord(changed.name, changed.groups)}
      onSaved={onSaved}
      onClose={onClose}
      createLabel={isNew ? texts.accept : undefined}
    >
      {word.name === '' && (
        <Field label={texts.name}>
          <input value={name} onChange={(event) => setName(event.target.value)} maxLength={200} required />
        </Field>
      )}
      <FoodGroupChoice
        legend={texts.groups}
        chosen={groups}
        onChange={setGroups}
        problem={!isNew && groups.length === 0 ? texts.noGroup : undefined}
      />
    </FormDialog>
  )
}
