import { useState } from 'react'
import type { FridgeItem } from '../../shared/types'
import { useTexts } from '../language'
import { COMMON } from './common.texts'
import { FridgeFields } from './FridgeFields'
import { draftOf, inputOf } from './fridgeItems'
import { usePlanner } from './page'
import { FormDialog } from './parts'

type Props = { flatId: string; item: FridgeItem; onClose: () => void; onSaved: () => Promise<void> }

/** Changes the amount, the unit, and the date of one ingredient. */
export function FridgeItemDialog({ flatId, item, onClose, onSaved }: Props) {
  const api = usePlanner()
  const common = useTexts(COMMON)
  const [draft, setDraft] = useState(() => draftOf(item))

  return (
    <FormDialog
      title={common.editNamed(item.ingredient)}
      value={inputOf(draft)}
      write={(input) => api.setFridgeItem(flatId, item.ingredient, input)}
      onSaved={onSaved}
      onClose={onClose}
    >
      <FridgeFields draft={draft} onChange={setDraft} />
    </FormDialog>
  )
}
