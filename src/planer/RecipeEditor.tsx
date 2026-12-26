import { Btn, Card } from '@rbe/orgme-ui'
import { useState } from 'react'
import type { Recipe, RecipeIngredient } from '../../shared/types'
import { IngredientRows } from './IngredientRows'
import { hasText } from './mealDraft'
import { wholeNumber } from './numbers'
import { usePlanner } from './page'
import { ActionBtn, Field, SaveProblem } from './parts'
import { useSave } from './useSave'

type Props = {
  recipe: Recipe
  /** Ingredients that are proposed and not stored yet. */
  draft?: RecipeIngredient[]
  onSaved: () => Promise<void>
  onClose: () => void
}

/**
 * The draft is a copy that is taken when editing starts. A reload of the recipe (a vote on this page)
 * does not touch it, so unsaved edits survive. Leaving the editor discards it.
 */
export function RecipeEditor({ recipe, draft, onSaved, onClose }: Props) {
  const api = usePlanner()
  const save = useSave()
  const [title, setTitle] = useState(recipe.title)
  const [servings, setServings] = useState(String(recipe.servings))
  const [prep, setPrep] = useState(String(recipe.prepTimeMins))
  const [ingredients, setIngredients] = useState<RecipeIngredient[]>(draft ?? recipe.ingredients)
  const servingsValue = wholeNumber(servings, 100)
  const prepValue = wholeNumber(prep, 1440)

  async function submit() {
    const saved = await save.run(async () => {
      await api.updateRecipe(recipe.id, {
        title: title.trim(),
        servings: servingsValue,
        prepTimeMins: prepValue,
        ingredients: ingredients.filter(hasText),
      })
      await onSaved()
    })
    if (saved) onClose()
  }

  return (
    <Card title="Rezept bearbeiten">
      <form
        className="ernaehrung-planer-stack"
        onSubmit={(event) => {
          event.preventDefault()
          void submit()
        }}
      >
        {draft && <p className="ui-note">Vorschlag der KI – noch nicht gespeichert.</p>}
        <Field label="Titel">
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={200}
            required
            // The button that asked for the draft is gone, so the focus comes here.
            autoFocus={!!draft}
          />
        </Field>
        <Field label="Portionen">
          <input inputMode="numeric" value={servings} onChange={(event) => setServings(event.target.value)} />
        </Field>
        {servingsValue === undefined && (
          <p className="ernaehrung-planer-problem">Bitte eine ganze Zahl von 0 bis 100 eingeben.</p>
        )}
        <Field label="Vorbereitungszeit (Min.)">
          <input inputMode="numeric" value={prep} onChange={(event) => setPrep(event.target.value)} />
        </Field>
        {prepValue === undefined && (
          <p className="ernaehrung-planer-problem">Bitte eine ganze Zahl von 0 bis 1440 eingeben.</p>
        )}
        <IngredientRows ingredients={ingredients} onChange={setIngredients} />
        <SaveProblem save={save} />
        <div className="ernaehrung-planer-row">
          <ActionBtn
            type="submit"
            busy={save.pending}
            disabled={!title.trim() || servingsValue === undefined || prepValue === undefined}
          >
            {save.pending ? 'Speichern …' : 'Speichern'}
          </ActionBtn>
          <Btn variant="secondary" onClick={onClose}>
            Abbrechen
          </Btn>
        </div>
      </form>
    </Card>
  )
}
