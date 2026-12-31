import { Card } from '@rbe/orgme-ui'
import { useState } from 'react'
import type { RecipeInput } from '../../shared/types'
import { useTexts } from '../language'
import { recipeHref } from './dayQuery'
import { usePlanner } from './page'
import { ActionBtn, SaveProblem } from './parts'
import { SUGGEST_TEXTS } from './suggest.texts'
import { useSave } from './useSave'

/** One suggestion of the AI. day is the query that the link to the saved recipe keeps. */
export function SuggestionCard({ suggestion, day }: { suggestion: RecipeInput; day: string }) {
  const api = usePlanner()
  const save = useSave()
  const texts = useTexts(SUGGEST_TEXTS)
  const [savedId, setSavedId] = useState('')

  async function store() {
    await save.run(async () => {
      const recipe = await api.createRecipe(suggestion)
      setSavedId(recipe.id)
    })
  }

  return (
    <Card title={suggestion.title}>
      <p className="ui-sub">{texts.times(suggestion.prepTimeMins, suggestion.cookTimeMins)}</p>
      {suggestion.description && <p>{suggestion.description}</p>}
      <ul>
        {suggestion.ingredients.map((ingredient, index) => (
          <li key={index}>
            {ingredient.quantity} {ingredient.unit} {ingredient.name}
          </li>
        ))}
      </ul>
      <SaveProblem save={save} />
      <div className="ernaehrung-planer-row">
        <ActionBtn variant="secondary" busy={save.pending} idle={!!savedId} onClick={() => void store()}>
          {savedId ? texts.saved : texts.save}
        </ActionBtn>
        {savedId && <a href={recipeHref(savedId, day)}>{texts.openSaved}</a>}
      </div>
    </Card>
  )
}
