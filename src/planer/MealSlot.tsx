import { Badge, Btn, Card } from '@rbe/orgme-ui'
import type { OwnWordLookup } from '../../shared/ingredients.mjs'
import type { Meal, MealType, MergedProfile } from '../../shared/types'
import { useTexts } from '../language'
import { COMMON } from './common.texts'
import { DAY_TEXTS } from './day.texts'
import { IngredientRows } from './IngredientRows'
import { LABELS } from './labels'
import { ingredientMarks } from './mealDraft'

type Props = {
  type: MealType
  meals: Meal[]
  profile: MergedProfile
  fridge: string[]
  ownWords: OwnWordLookup
  onAdd: () => void
  onChange: (meal: Meal) => void
  onRemove: (meal: Meal) => void
}

export function MealSlot({ type, meals, profile, fridge, ownWords, onAdd, onChange, onRemove }: Props) {
  const texts = useTexts(DAY_TEXTS)
  const common = useTexts(COMMON)
  const label = useTexts(LABELS).mealType[type]

  function marks(name: string) {
    const found = ingredientMarks(name, profile, fridge, ownWords)
    return (
      <>
        {found.inFridge && <Badge tone="ok">{texts.inFridge}</Badge>}
        {found.excluded && <Badge tone="bad">{texts.excluded}</Badge>}
      </>
    )
  }

  return (
    <Card title={label}>
      {meals.length === 0 && <p className="ui-empty">{texts.nothingPlanned}</p>}
      {meals.map((meal) => (
        <div key={meal.id} className="ernaehrung-planer-stack ernaehrung-planer-meal">
          <div className="ernaehrung-planer-row">
            <input
              className="ernaehrung-planer-grow"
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
          <IngredientRows
            ingredients={meal.ingredients}
            onChange={(ingredients) => onChange({ ...meal, ingredients })}
            marks={(ingredient) => marks(ingredient.name)}
          />
        </div>
      ))}
      <Btn variant="secondary" aria-label={texts.addMeal(label)} onClick={onAdd}>
        {texts.add}
      </Btn>
    </Card>
  )
}
