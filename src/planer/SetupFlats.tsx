import { Badge, Btn, EmptyState } from '@rbe/orgme-ui'
import { useState } from 'react'
import type { Flat } from '../../shared/types'
import { FlatDialog, type FlatDraft } from './FlatDialog'
import { FLAT_TYPE_LABEL } from './labels'

const SUGGESTIONS: Pick<Flat, 'name' | 'type'>[] = [
  { name: 'Wohnung A', type: 'home' },
  { name: 'Wohnung B', type: 'home' },
  { name: 'Reisewohnung', type: 'travel' },
]

export function SetupFlats({ flats, onSaved }: { flats: Flat[]; onSaved: () => Promise<void> }) {
  const [editing, setEditing] = useState<FlatDraft | null>(null)
  const isPrimary = flats.length === 0
  const taken = new Set(flats.map((flat) => flat.name.trim().toLowerCase()))
  const suggestions = SUGGESTIONS.filter((suggestion) => !taken.has(suggestion.name.toLowerCase()))
  return (
    <>
      {flats.length === 0 && (
        <EmptyState>
          Noch keine Wohnung angelegt. Ohne Wohnung lassen sich weder Anwesenheit noch Einkauf planen.
        </EmptyState>
      )}
      <ul className="ernaehrung-planer-list">
        {flats.map((flat) => (
          <li key={flat.id}>
            {flat.name} <Badge>{FLAT_TYPE_LABEL[flat.type]}</Badge>
          </li>
        ))}
      </ul>
      <div className="ernaehrung-planer-row" role="group" aria-label="Vorschläge">
        {suggestions.map((suggestion) => (
          <Btn key={suggestion.name} variant="secondary" onClick={() => setEditing({ ...suggestion, isPrimary })}>
            {suggestion.name} übernehmen
          </Btn>
        ))}
        <Btn onClick={() => setEditing({ name: '', type: 'home', isPrimary })}>Neue Wohnung</Btn>
      </div>
      {editing && <FlatDialog flat={editing} onClose={() => setEditing(null)} onSaved={onSaved} />}
    </>
  )
}
