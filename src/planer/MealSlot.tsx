import { Badge, Btn, Card } from '@rbe/orgme-ui'
import type { Meal, MealType } from '../../shared/types'
import { useTexts } from '../language'
import { COMMON } from './common.texts'
import { DAY_TEXTS } from './day.texts'
import { IngredientRows } from './IngredientRows'
import { LABELS } from './labels'
import { amountsOf, ingredientMarks, isBlank, type MarkSources } from './mealDraft'

type Props = {
  type: MealType
  meals: Meal[]
  stored: Meal[]
  marks: MarkSources
  flatName: (id: string) => string
  onAdd: () => void
  onChange: (meal: Meal) => void
  onRemove: (meal: Meal) => void
}

export function MealSlot({ type, meals, stored, marks, flatName, onAdd, onChange, onRemove }: Props) {
  const texts = useTexts(DAY_TEXTS)
  const common = useTexts(COMMON)
  const label = useTexts(LABELS).mealType[type]

  function badges(name: string) {
    const found = ingredientMarks(name, marks)
    const isEnough = found.toBuy.length === 0 && found.toBring.length === 0
    return (
      <>
        {found.inFridge && isEnough && <Badge tone="ok">{texts.inFridge}</Badge>}
        {found.inFridge && found.toBuy.length > 0 && (
          <Badge tone="warn">{texts.fridgeShort(amountsOf(found.toBuy))}</Badge>
        )}
        {found.toBring.map((item) => (
          <Badge key={item.sourceFlatId}>{texts.bring(amountsOf([item]), flatName(item.sourceFlatId ?? ''))}</Badge>
        ))}
        {found.excluded && <Badge tone="bad">{texts.excluded}</Badge>}
      </>
    )
  }

  return (
    <Card title={label}>
      {meals.length === 0 && <p className="ui-empty">{texts.nothingPlanned}</p>}
      {meals.map((meal) => (
        <div key={meal.id} className="foodie-planer-stack foodie-planer-meal">
          <div className="foodie-planer-row">
            <input
              className="foodie-planer-grow"
              aria-label={texts.dishName}
              placeholder={texts.dish}
              maxLength={200}
              value={meal.name ?? ''}
              onChange={(event) => onChange({ ...meal, name: event.target.value })}
            />
            <Btn variant="ghost" aria-label={texts.removeDish} onClick={() => onRemove(meal)}>
              {common.remove}
            </Btn>
          </div>
          {isBlank(meal) && stored.some(({ id }) => id === meal.id) && <p className="ui-note">{texts.blankStays}</p>}
          <IngredientRows
            ingredients={meal.ingredients}
            onChange={(ingredients) => onChange({ ...meal, ingredients })}
            marks={(ingredient) => badges(ingredient.name)}
          />
        </div>
      ))}
      <Btn variant="secondary" aria-label={texts.addMeal(label)} onClick={onAdd}>
        {texts.add}
      </Btn>
    </Card>
  )
}
