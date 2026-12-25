import { Btn, EmptyState, PageHead } from '@rbe/orgme-ui'
import { useCallback, useState } from 'react'
import type { Recipe } from '../../shared/types'
import { plannerPage, usePlanner } from './page'
import { LoadView, SaveProblem } from './parts'
import { PlanRecipe } from './PlanRecipe'
import { RecipeEditor } from './RecipeEditor'
import { RecipeView } from './RecipeView'
import { RecipeVotes } from './RecipeVotes'
import { useLoad } from './useLoad'
import { useSave } from './useSave'

function RecipeDetail() {
  const api = usePlanner()
  const [id] = useState(() => new URLSearchParams(window.location.search).get('id') ?? '')
  const load = useLoad(
    useCallback(async () => {
      const [recipes, persons, flats] = await Promise.all([api.listRecipes(), api.listPersons(), api.listFlats()])
      return { recipe: recipes.find((recipe) => recipe.id === id), persons, flats }
    }, [api, id]),
  )
  const [editing, setEditing] = useState(false)
  const remove = useSave()

  async function deleteRecipe(recipe: Recipe) {
    if (!window.confirm(`Rezept „${recipe.title}“ löschen?`)) return
    const deleted = await remove.run(() => api.deleteRecipe(recipe.id))
    if (deleted) window.location.assign('rezepte')
  }

  return (
    <>
      <a href="rezepte">‹ Rezepte</a>
      <LoadView load={load}>
        {({ recipe, persons, flats }) =>
          !recipe ? (
            <EmptyState>Rezept nicht gefunden.</EmptyState>
          ) : (
            <>
              <PageHead
                title={recipe.title}
                sub={`${recipe.prepTimeMins} Min. Vorbereitung · Portionen: ${recipe.servings}`}
              >
                <div className="ernaehrung-planer-row">
                  {!editing && (
                    <Btn variant="secondary" onClick={() => setEditing(true)}>
                      Bearbeiten
                    </Btn>
                  )}
                  <Btn variant="ghost" disabled={remove.pending} onClick={() => void deleteRecipe(recipe)}>
                    Löschen
                  </Btn>
                </div>
                <SaveProblem save={remove} />
              </PageHead>
              {editing ? (
                <RecipeEditor recipe={recipe} onSaved={load.reload} onClose={() => setEditing(false)} />
              ) : (
                <RecipeView recipe={recipe} />
              )}
              <RecipeVotes recipe={recipe} persons={persons} onSaved={load.reload} />
              <PlanRecipe recipe={recipe} flats={flats} onPlanned={load.reload} />
            </>
          )
        }
      </LoadView>
    </>
  )
}

export const RecipePage = plannerPage(RecipeDetail)
