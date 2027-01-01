import { Badge, Btn, Card } from '@rbe/orgme-ui'
import { useState } from 'react'
import type { Flat, FridgeItem } from '../../shared/types'
import { useLanguage, useTexts } from '../language'
import { COMMON } from './common.texts'
import { FRIDGE_TEXTS } from './fridge.texts'
import { FridgeAddForm } from './FridgeAddForm'
import { FridgeItemDialog } from './FridgeItemDialog'
import { byExpiry, isDayKey, isExpired } from './fridgeItems'
import { usePlanner } from './page'
import { ActionBtn, SaveProblem } from './parts'
import { useSave } from './useSave'
import { formatDate, todayKey } from './weekDates'

type Props = { flat: Flat; onChanged: () => Promise<void> }

/** The fridge of one flat. */
export function FridgeCard({ flat, onChanged }: Props) {
  const api = usePlanner()
  const language = useLanguage()
  const texts = useTexts(FRIDGE_TEXTS)
  const common = useTexts(COMMON)
  const remove = useSave()
  const [editing, setEditing] = useState<FridgeItem | null>(null)

  // The reload also runs after a failure, because another window can have removed the ingredient.
  const removeItem = (item: FridgeItem) =>
    remove.run(() => api.deleteFridgeItem(flat.id, item.ingredient).finally(onChanged))

  return (
    <Card title={flat.name}>
      <div className="ernaehrung-planer-stack">
        {flat.fridgeContents.length === 0 ? (
          <p className="ui-sub">{texts.empty}</p>
        ) : (
          <ul className="ernaehrung-planer-list">
            {byExpiry(flat.fridgeContents, language).map((item, index) => (
              <li key={index} className="ernaehrung-planer-split">
                <ItemText item={item} />
                <span className="ernaehrung-planer-row">
                  <Btn
                    variant="secondary"
                    size="sm"
                    aria-label={common.editNamed(item.ingredient)}
                    onClick={() => setEditing(item)}
                  >
                    {common.edit}
                  </Btn>
                  <ActionBtn
                    variant="ghost"
                    aria-label={texts.removeNamed(item.ingredient)}
                    busy={remove.pending}
                    onClick={() => void removeItem(item)}
                  >
                    {common.remove}
                  </ActionBtn>
                </span>
              </li>
            ))}
          </ul>
        )}
        <SaveProblem save={remove} />
        <FridgeAddForm flat={flat} onAdded={onChanged} />
      </div>
      {editing && (
        <FridgeItemDialog flatId={flat.id} item={editing} onClose={() => setEditing(null)} onSaved={onChanged} />
      )}
    </Card>
  )
}

function ItemText({ item }: { item: FridgeItem }) {
  const language = useLanguage()
  const texts = useTexts(FRIDGE_TEXTS)
  const { expiresAt } = item
  return (
    <span>
      {item.quantity} {item.unit} <strong>{item.ingredient}</strong>{' '}
      {expiresAt && (
        <span className="ui-sub">
          {texts.bestBefore(isDayKey(expiresAt) ? formatDate(expiresAt, language) : expiresAt)}
        </span>
      )}{' '}
      {isExpired(item, todayKey()) && <Badge tone="warn">{texts.expired}</Badge>}
    </span>
  )
}
