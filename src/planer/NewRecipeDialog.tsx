import { useState } from 'react'
import type { MealIngredient } from '../../shared/types'
import { useTexts } from '../language'
import { COMMON } from './common.texts'
import { IngredientRows } from './IngredientRows'
import { EMPTY_INGREDIENT } from './mealDraft'
import { usePlanner } from './page'
import { Field, FormDialog } from './parts'
import { RECIPE_TEXTS } from './recipes.texts'

export function NewRecipeDialog({ onClose, onSaved }: { onClose: () => void; onSaved: () => Promise<void> }) {
  const api = usePlanner()
  const texts = useTexts(RECIPE_TEXTS)
  const common = useTexts(COMMON)
  const [title, setTitle] = useState('')
  const [address, setAddress] = useState('')
  const [ingredients, setIngredients] = useState<MealIngredient[]>([{ ...EMPTY_INGREDIENT }])

  const recipe = {
    title: title.trim(),
    sourceUrl: address.trim() || undefined,
    ingredients: ingredients.filter((ingredient) => ingredient.name.trim()),
  }

  return (
    <FormDialog
      title={texts.newRecipe}
      value={recipe.title ? recipe : null}
      write={api.createRecipe}
      onSaved={onSaved}
      onClose={onClose}
      createLabel={common.create}
    >
      <Field label={texts.titleField}>
        <input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={200} required />
      </Field>
      <Field label={texts.address}>
        <input type="url" value={address} onChange={(event) => setAddress(event.target.value)} maxLength={2000} />
      </Field>
      <IngredientRows ingredients={ingredients} onChange={setIngredients} />
    </FormDialog>
  )
}
