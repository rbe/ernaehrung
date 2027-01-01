import { Btn, Card } from '@rbe/orgme-ui'
import { useState } from 'react'
import type { Recipe, RecipeIngredient } from '../../shared/types'
import { useTexts } from '../language'
import { DoneButtons, leaveWhenStored, SaveState } from '../SaveState'
import { useAutosave } from '../useAutosave'
import { COMMON } from './common.texts'
import { IngredientRows } from './IngredientRows'
import { hasText } from './mealDraft'
import { wholeNumber } from './numbers'
import { usePlanner } from './page'
import { Field } from './parts'
import { RECIPE_TEXTS } from './recipes.texts'

type Props = {
  recipe: Recipe
  /** Ingredients that are proposed and not stored yet. */
  draft?: RecipeIngredient[]
  onSaved: () => Promise<void>
  onClose: () => void
}

/**
 * The fields are a copy that is taken when editing starts. A reload of the recipe (a vote on this page) does not
 * touch them. Each change is saved at once, but a draft of the AI only after the person accepts it.
 */
export function RecipeEditor({ recipe, draft, onSaved, onClose }: Props) {
  const api = usePlanner()
  const texts = useTexts(RECIPE_TEXTS)
  const common = useTexts(COMMON)
  const [title, setTitle] = useState(recipe.title)
  const [servings, setServings] = useState(String(recipe.servings))
  const [prep, setPrep] = useState(String(recipe.prepTimeMins))
  const [ingredients, setIngredients] = useState<RecipeIngredient[]>(draft ?? recipe.ingredients)
  const servingsValue = wholeNumber(servings, 100)
  const prepValue = wholeNumber(prep, 1440)

  const [proposed, setProposed] = useState(!!draft)
  const isValid = !!title.trim() && servingsValue !== undefined && prepValue !== undefined
  const fields = {
    title: title.trim(),
    servings: servingsValue,
    prepTimeMins: prepValue,
    ingredients: ingredients.filter(hasText),
  }
  const write = (changed: typeof fields) => api.updateRecipe(recipe.id, changed)
  const store = async (changed: typeof fields) => {
    await write(changed)
    await onSaved()
  }
  const save = useAutosave(isValid && !proposed ? fields : null, store, {
    leave: write,
    typed: [proposed, title, servings, prep, ingredients],
  })

  return (
    <Card title={texts.editRecipe}>
      <form
        className="foodie-planer-stack"
        onBlur={save.onBlur}
        onSubmit={(event) => {
          event.preventDefault()
          if (!proposed) void leaveWhenStored(save, onClose)
        }}
      >
        {proposed && <p className="ui-note">{texts.draft}</p>}
        <Field label={texts.titleField}>
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={200}
            required
            // The button that asked for the draft is gone, so the focus comes here.
            autoFocus={!!draft}
          />
        </Field>
        <Field label={texts.servings}>
          <input inputMode="numeric" value={servings} onChange={(event) => setServings(event.target.value)} />
        </Field>
        {servingsValue === undefined && <p className="foodie-planer-problem">{common.wholeNumber(100)}</p>}
        <Field label={texts.prep}>
          <input inputMode="numeric" value={prep} onChange={(event) => setPrep(event.target.value)} />
        </Field>
        {prepValue === undefined && <p className="foodie-planer-problem">{common.wholeNumber(1440)}</p>}
        <IngredientRows ingredients={ingredients} onChange={setIngredients} />
        <SaveState save={save} invalid={proposed ? '' : title.trim() ? undefined : texts.titleMissing} />
        <div className="foodie-planer-row">
          {proposed ? (
            <>
              <Btn disabled={!isValid} onClick={() => setProposed(false)}>
                {texts.acceptDraft}
              </Btn>
              <Btn variant="secondary" onClick={onClose}>
                {texts.discardDraft}
              </Btn>
            </>
          ) : (
            <DoneButtons save={save} onDone={onClose} submit />
          )}
        </div>
      </form>
    </Card>
  )
}
