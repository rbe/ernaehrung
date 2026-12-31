import { Btn, EmptyState, PageHead } from '@rbe/orgme-ui'
import { useCallback, useState } from 'react'
import type { Recipe, RecipeIngredient } from '../../shared/types'
import { useTexts } from '../language'
import { AdaptRecipe } from './AdaptRecipe'
import { COMMON } from './common.texts'
import { dayParams, readDayQuery } from './dayQuery'
import { plannerPage, usePlanner } from './page'
import { ActionBtn, BackLink, LoadView, SaveProblem } from './parts'
import { PlanRecipe } from './PlanRecipe'
import { RecipeEditor } from './RecipeEditor'
import { RECIPE_TEXTS } from './recipes.texts'
import { RecipeView } from './RecipeView'
import { RecipeVotes } from './RecipeVotes'
import { useLoad } from './useLoad'
import { useSave } from './useSave'

function RecipeDetail() {
  const api = usePlanner()
  const texts = useTexts(RECIPE_TEXTS)
  const common = useTexts(COMMON)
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
    if (remove.pending || !window.confirm(texts.confirmDelete(recipe.title))) return
    const deleted = await remove.run(() => api.deleteRecipe(recipe.id))
    if (deleted) window.location.assign('rezepte')
  }

  return (
    <>
      <BackLink href={day ? `rezepte?${day}` : 'rezepte'}>{texts.title}</BackLink>
      <LoadView load={load}>
        {({ recipe, persons, flats }) =>
          !recipe ? (
            <EmptyState>{texts.notFound}</EmptyState>
          ) : (
            <>
              <PageHead title={recipe.title} sub={texts.times(recipe.prepTimeMins, recipe.servings)}>
                <div className="ernaehrung-planer-row">
                  {!editor && (
                    <Btn variant="secondary" onClick={() => setEditor({})}>
                      {common.edit}
                    </Btn>
                  )}
                  <ActionBtn variant="ghost" busy={remove.pending} onClick={() => void deleteRecipe(recipe)}>
                    {common.delete}
                  </ActionBtn>
                  {!editor && recipe.incompatibleProfileIds.length > 0 && (
                    <AdaptRecipe recipe={recipe} onAdapted={(draft) => setEditor({ draft })} />
                  )}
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
