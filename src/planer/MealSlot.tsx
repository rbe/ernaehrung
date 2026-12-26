import { Badge, Btn, Card } from '@rbe/orgme-ui'
import type { Meal, MealType } from '../../shared/types'
import { IngredientRows } from './IngredientRows'
import { MEAL_TYPE_LABEL } from './labels'
import { ingredientMarks } from './mealDraft'

type Props = {
  type: MealType
  meals: Meal[]
  excluded: string[]
  fridge: string[]
  onAdd: () => void
  onChange: (meal: Meal) => void
  onRemove: (meal: Meal) => void
}

export function MealSlot({ type, meals, excluded, fridge, onAdd, onChange, onRemove }: Props) {
  const label = MEAL_TYPE_LABEL[type]

  function marks(name: string) {
    const found = ingredientMarks(name, excluded, fridge)
    return (
      <>
        {found.inFridge && <Badge tone="ok">Im Kühlschrank</Badge>}
        {found.excluded && <Badge tone="bad">Ausgeschlossen</Badge>}
      </>
    )
  }

  return (
    <Card title={label}>
      {meals.length === 0 && <p className="ui-empty">Noch nichts geplant.</p>}
      {meals.map((meal) => (
        <div key={meal.id} className="ernaehrung-planer-stack ernaehrung-planer-meal">
          <div className="ernaehrung-planer-row">
            <input
              className="ernaehrung-planer-grow"
              aria-label="Gerichtname"
              placeholder="Gericht"
              maxLength={200}
              value={meal.name ?? ''}
              onChange={(event) => onChange({ ...meal, name: event.target.value })}
            />
            <Btn variant="ghost" aria-label="Gericht entfernen" onClick={() => onRemove(meal)}>
              Entfernen
            </Btn>
          </div>
          <IngredientRows
            ingredients={meal.ingredients}
            onChange={(ingredients) => onChange({ ...meal, ingredients })}
            marks={(ingredient) => marks(ingredient.name)}
          />
        </div>
      ))}
      <Btn variant="secondary" aria-label={`${label} hinzufügen`} onClick={onAdd}>
        Hinzufügen
      </Btn>
    </Card>
  )
}
