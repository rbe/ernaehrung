import { useState } from 'react'
import type { MealIngredient } from '../../shared/types'
import { useTexts } from '../language'
import { IngredientRows } from './IngredientRows'
import { EMPTY_INGREDIENT } from './mealDraft'
import { usePlanner } from './page'
import { Field, FormDialog } from './parts'
import { RECIPE_TEXTS } from './recipes.texts'
import { useSave } from './useSave'

export function NewRecipeDialog({ onClose, onSaved }: { onClose: () => void; onSaved: () => Promise<void> }) {
  const api = usePlanner()
  const save = useSave()
  const texts = useTexts(RECIPE_TEXTS)
  const [title, setTitle] = useState('')
  const [address, setAddress] = useState('')
  const [ingredients, setIngredients] = useState<MealIngredient[]>([{ ...EMPTY_INGREDIENT }])

  async function submit() {
    const saved = await save.run(async () => {
      await api.createRecipe({
        title: title.trim(),
        sourceUrl: address.trim() || undefined,
        ingredients: ingredients.filter((ingredient) => ingredient.name.trim()),
      })
      await onSaved()
    })
    if (saved) onClose()
  }

  return (
    <FormDialog
      title={texts.newRecipe}
      save={save}
      submitDisabled={!title.trim()}
      onClose={onClose}
      onSubmit={() => void submit()}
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
