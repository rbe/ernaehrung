import { useTexts } from '../language'
import { FRIDGE_TEXTS } from './fridge.texts'
import type { FridgeDraft } from './fridgeItems'
import { Field } from './parts'

type Props = { draft: FridgeDraft; onChange: (draft: FridgeDraft) => void }

/** The amount, the unit, and the best-before date of an ingredient. */
export function FridgeFields({ draft, onChange }: Props) {
  const texts = useTexts(FRIDGE_TEXTS)
  return (
    <div className="ernaehrung-planer-filters">
      <Field label={texts.quantity}>
        <input
          value={draft.quantity}
          onChange={(event) => onChange({ ...draft, quantity: event.target.value })}
          maxLength={50}
        />
      </Field>
      <Field label={texts.unit}>
        <input
          value={draft.unit}
          onChange={(event) => onChange({ ...draft, unit: event.target.value })}
          maxLength={50}
        />
      </Field>
      <Field label={texts.expiresAt}>
        <input
          type="date"
          min="1900-01-01"
          max="2999-12-31"
          value={draft.expiresAt}
          onChange={(event) => onChange({ ...draft, expiresAt: event.target.value })}
        />
      </Field>
    </div>
  )
}
