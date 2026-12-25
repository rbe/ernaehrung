import { Btn, EmptyState, PageHead } from '@rbe/orgme-ui'
import { useCallback, useState } from 'react'
import type { Recipe, RecipeIngredient } from '../../shared/types'
import { AdaptRecipe } from './AdaptRecipe'
import { dayParams, readDayQuery } from './dayQuery'
import { plannerPage, usePlanner, useShell } from './page'
import { ActionBtn, BackLink, LoadView, SaveProblem } from './parts'
import { PlanRecipe } from './PlanRecipe'
import { RecipeEditor } from './RecipeEditor'
import { RecipeView } from './RecipeView'
import { RecipeVotes } from './RecipeVotes'
import { useLoad } from './useLoad'
import { useSave } from './useSave'

function RecipeDetail() {
  const api = usePlanner()
  const { askAi } = useShell()
  const [day] = useState(() => dayParams(readDayQuery()))
  const [id] = useState(() => new URLSearchParams(window.location.search).get('id') ?? '')
  const load = useLoad(
    useCallback(async () => {
      const [recipes, persons, flats] = await Promise.all([api.listRecipes(), api.listPersons(), api.listFlats()])
      return { recipe: recipes.find((recipe) => recipe.id === id), persons, flats }
    }, [api, id]),
  )
  // null: the recipe is shown. draft: ingredients that the AI proposed and the person has not saved.
  const [editor, setEditor] = useState<{ draft?: RecipeIngredient[] } | null>(null)
  const remove = useSave()

  async function deleteRecipe(recipe: Recipe) {
    if (remove.pending || !window.confirm(`Rezept „${recipe.title}“ löschen?`)) return
    const deleted = await remove.run(() => api.deleteRecipe(recipe.id))
    if (deleted) window.location.assign('rezepte')
  }

  return (
    <>
      <BackLink href={day ? `rezepte?${day}` : 'rezepte'}>Rezepte</BackLink>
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
                  {!editor && (
                    <Btn variant="secondary" onClick={() => setEditor({})}>
                      Bearbeiten
                    </Btn>
                  )}
                  {!editor && askAi && recipe.incompatibleProfileIds.length > 0 && (
                    <AdaptRecipe recipe={recipe} askAi={askAi} onAdapted={(draft) => setEditor({ draft })} />
                  )}
                  <ActionBtn variant="ghost" busy={remove.pending} onClick={() => void deleteRecipe(recipe)}>
                    Löschen
                  </ActionBtn>
                </div>
                <SaveProblem save={remove} />
              </PageHead>
              {editor ? (
                <RecipeEditor
                  recipe={recipe}
                  draft={editor.draft}
                  onSaved={load.reload}
                  onClose={() => setEditor(null)}
                />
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
