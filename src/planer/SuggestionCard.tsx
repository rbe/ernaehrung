import { Card } from '@rbe/orgme-ui'
import { useState } from 'react'
import type { RecipeInput } from '../../shared/types'
import { recipeHref } from './dayQuery'
import { usePlanner } from './page'
import { ActionBtn, SaveProblem } from './parts'
import { useSave } from './useSave'

/** One suggestion of the AI. day is the query that the link to the saved recipe keeps. */
export function SuggestionCard({ suggestion, day }: { suggestion: RecipeInput; day: string }) {
  const api = usePlanner()
  const save = useSave()
  const [savedId, setSavedId] = useState('')

  async function store() {
    await save.run(async () => {
      const recipe = await api.createRecipe(suggestion)
      setSavedId(recipe.id)
    })
  }

  return (
    <Card title={suggestion.title}>
      <p className="ui-sub">
        {suggestion.prepTimeMins} Min. Vorbereitung · {suggestion.cookTimeMins} Min. Kochen
      </p>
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
          {savedId ? 'Gespeichert' : 'In Rezepte speichern'}
        </ActionBtn>
        {savedId && <a href={recipeHref(savedId, day)}>Gespeichertes Rezept öffnen</a>}
      </div>
    </Card>
  )
}
