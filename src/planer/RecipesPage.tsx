import { Badge, Btn, Card, EmptyState, PageHead, type BadgeTone } from '@rbe/orgme-ui'
import { useCallback, useState } from 'react'
import type { Recipe } from '../../shared/types'
import { dayParams, readDayQuery, recipeHref } from './dayQuery'
import { useTexts } from '../language'
import { LABELS } from './labels'
import { NewRecipeDialog } from './NewRecipeDialog'
import { plannerPage, usePlanner } from './page'
import { LoadView } from './parts'
import { compatibility, filterRecipes, NO_FILTER, type Compatibility } from './recipeFilter'
import { RecipeFilters } from './RecipeFilters'
import { RECIPE_TEXTS } from './recipes.texts'
import { useLoad } from './useLoad'

const TONE: Record<Compatibility, BadgeTone> = { full: 'ok', partial: 'neutral', conflict: 'bad' }

function Recipes() {
  const api = usePlanner()
  const texts = useTexts(RECIPE_TEXTS)
  const load = useLoad(useCallback(() => api.listRecipes(), [api]))
  const [filter, setFilter] = useState(NO_FILTER)
  const [creating, setCreating] = useState(false)
  // Set when the person comes from a day.
  const [day] = useState(() => dayParams(readDayQuery()))

  return (
    <>
      <PageHead title={texts.title} sub={texts.sub}>
        <Btn onClick={() => setCreating(true)}>{texts.newRecipe}</Btn>
      </PageHead>
      <RecipeFilters filter={filter} onChange={setFilter} />
      <LoadView load={load}>
        {(recipes) => {
          if (recipes.length === 0) return <EmptyState>{texts.none}</EmptyState>
          const shown = filterRecipes(recipes, filter)
          if (shown.length === 0) return <EmptyState>{texts.noMatch}</EmptyState>
          return (
            <ul className="ui-grid ernaehrung-planer-list">
              {shown.map((recipe) => (
                <RecipeCard key={recipe.id} recipe={recipe} day={day} />
              ))}
            </ul>
          )
        }}
      </LoadView>
      {creating && <NewRecipeDialog onClose={() => setCreating(false)} onSaved={load.reload} />}
    </>
  )
}

function RecipeCard({ recipe, day }: { recipe: Recipe; day: string }) {
  const texts = useTexts(RECIPE_TEXTS)
  const labels = useTexts(LABELS)
  const state = compatibility(recipe)
  return (
    <li>
      <Card>
        <h2>
          <a href={recipeHref(recipe.id, day)}>{recipe.title}</a>
        </h2>
        <Badge tone={TONE[state]}>{labels.compatibility[state]}</Badge>
        <p className="ui-sub">{texts.times(recipe.prepTimeMins, recipe.servings)}</p>
        <p className="ui-sub">{texts.origin(labels.source[recipe.sourceType], recipe.likes.length)}</p>
        <p className="ui-sub">{texts.ingredientCount(recipe.ingredients.length)}</p>
      </Card>
    </li>
  )
}

export const RecipesPage = plannerPage(Recipes)
