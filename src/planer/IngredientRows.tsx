import { Btn } from '@rbe/orgme-ui'
import type { ReactNode } from 'react'
import type { MealIngredient } from '../../shared/types'
import { EMPTY_INGREDIENT } from './mealDraft'

type Props<T extends MealIngredient> = {
  ingredients: T[]
  onChange: (ingredients: (T | MealIngredient)[]) => void
  /** Marks beside a row. */
  marks?: (ingredient: MealIngredient) => ReactNode
}

const COLUMNS = [
  ['name', 'Zutat', 200],
  ['quantity', 'Menge', 50],
  ['unit', 'Einheit', 50],
] as const

export function IngredientRows<T extends MealIngredient>({ ingredients, onChange, marks }: Props<T>) {
  return (
    <div className="ernaehrung-planer-stack">
      {ingredients.map((ingredient, index) => (
        // By position: the inputs are controlled, so a removed row leaves no old text behind. A key with
        // the name would remount the row on each key stroke and throw the focus out of the input.
        <div key={index} className="ernaehrung-planer-ingredient">
          {COLUMNS.map(([field, label, maxLength]) => (
            <input
              key={field}
              className={`ernaehrung-planer-${field}`}
              aria-label={label}
              placeholder={label}
              maxLength={maxLength}
              value={ingredient[field]}
              onChange={(event) =>
                onChange(ingredients.map((row, at) => (at === index ? { ...row, [field]: event.target.value } : row)))
              }
            />
          ))}
          {marks?.(ingredient)}
          <Btn
            variant="ghost"
            size="sm"
            aria-label={`Zutat ${index + 1} entfernen`}
            onClick={() => onChange(ingredients.filter((_, at) => at !== index))}
          >
            Entfernen
          </Btn>
        </div>
      ))}
      <div>
        <Btn variant="secondary" size="sm" onClick={() => onChange([...ingredients, { ...EMPTY_INGREDIENT }])}>
          Zutat hinzufügen
        </Btn>
      </div>
    </div>
  )
}
