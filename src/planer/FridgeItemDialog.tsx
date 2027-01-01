import { useState } from 'react'
import type { FridgeItem } from '../../shared/types'
import { useTexts } from '../language'
import { COMMON } from './common.texts'
import { FridgeFields } from './FridgeFields'
import { draftOf, inputOf } from './fridgeItems'
import { usePlanner } from './page'
import { FormDialog } from './parts'
import { useSave } from './useSave'

type Props = { flatId: string; item: FridgeItem; onClose: () => void; onSaved: () => Promise<void> }

/** Changes the amount, the unit, and the date of one ingredient. */
export function FridgeItemDialog({ flatId, item, onClose, onSaved }: Props) {
  const api = usePlanner()
  const save = useSave()
  const common = useTexts(COMMON)
  const [draft, setDraft] = useState(() => draftOf(item))

  async function submit() {
    const saved = await save.run(async () => {
      await api.setFridgeItem(flatId, item.ingredient, inputOf(draft))
      await onSaved()
    })
    if (saved) onClose()
  }

  return (
    <FormDialog title={common.editNamed(item.ingredient)} save={save} onClose={onClose} onSubmit={() => void submit()}>
      <FridgeFields draft={draft} onChange={setDraft} />
    </FormDialog>
  )
}
