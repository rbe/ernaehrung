import { Badge, Btn, EmptyState } from '@rbe/orgme-ui'
import { useState } from 'react'
import type { Flat } from '../../shared/types'
import { useLanguage, useTexts, type Language } from '../language'
import { FLAT_TEXTS } from './flats.texts'
import { FlatDialog, type FlatDraft } from './FlatDialog'
import { LABELS } from './labels'
import { SETUP_TEXTS } from './setup.texts'

type Suggestion = Pick<Flat, 'name' | 'type'> & { key: 'firstFlat' | 'secondFlat' | 'travelFlat' }

const SUGGESTIONS: Pick<Suggestion, 'key' | 'type'>[] = [
  { key: 'firstFlat', type: 'home' },
  { key: 'secondFlat', type: 'home' },
  { key: 'travelFlat', type: 'travel' },
]

/** The suggestions that no flat has yet, under its name of any language. */
function openSuggestions(flats: Flat[], language: Language): Suggestion[] {
  const taken = new Set(flats.map((flat) => flat.name.trim().toLowerCase()))
  const isTaken = (key: Suggestion['key']) =>
    Object.values(SETUP_TEXTS).some((texts) => taken.has(texts[key].toLowerCase()))
  return SUGGESTIONS.filter(({ key }) => !isTaken(key)).map((each) => ({
    ...each,
    name: SETUP_TEXTS[language][each.key],
  }))
}

export function SetupFlats({ flats, onSaved }: { flats: Flat[]; onSaved: () => Promise<void> }) {
  const [editing, setEditing] = useState<FlatDraft | null>(null)
  const isPrimary = flats.length === 0
  const texts = useTexts(SETUP_TEXTS)
  const flatTexts = useTexts(FLAT_TEXTS)
  const labels = useTexts(LABELS)
  const suggestions = openSuggestions(flats, useLanguage())
  return (
    <>
      {flats.length === 0 && <EmptyState>{texts.noFlats}</EmptyState>}
      <ul className="ernaehrung-planer-list">
        {flats.map((flat) => (
          <li key={flat.id}>
            {flat.name} <Badge>{labels.flatType[flat.type]}</Badge>
          </li>
        ))}
      </ul>
      <div className="ernaehrung-planer-row" role="group" aria-label={texts.suggestions}>
        {suggestions.map((suggestion) => (
          <Btn
            key={suggestion.key}
            variant="secondary"
            onClick={() => setEditing({ name: suggestion.name, type: suggestion.type, isPrimary })}
          >
            {texts.takeFlat(suggestion.name)}
          </Btn>
        ))}
        <Btn onClick={() => setEditing({ name: '', type: 'home', isPrimary })}>{flatTexts.newFlat}</Btn>
      </div>
      {editing && <FlatDialog flat={editing} onClose={() => setEditing(null)} onSaved={onSaved} />}
    </>
  )
}
