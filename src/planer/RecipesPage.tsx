import { Badge, Btn, Card, EmptyState, PageHead, type BadgeTone } from '@rbe/orgme-ui'
import { useCallback, useState } from 'react'
import type { Recipe } from '../../shared/types'
import { dayParams, readDayQuery, recipeHref } from './dayQuery'
import { SOURCE_LABEL } from './labels'
import { NewRecipeDialog } from './NewRecipeDialog'
import { plannerPage, usePlanner } from './page'
import { LoadView } from './parts'
import { COMPATIBILITY_LABEL, compatibility, filterRecipes, NO_FILTER, type Compatibility } from './recipeFilter'
import { RecipeFilters } from './RecipeFilters'
import { useLoad } from './useLoad'

const TONE: Record<Compatibility, BadgeTone> = { full: 'ok', partial: 'neutral', conflict: 'bad' }

function Recipes() {
  const api = usePlanner()
  const load = useLoad(useCallback(() => api.listRecipes(), [api]))
  const [filter, setFilter] = useState(NO_FILTER)
  const [creating, setCreating] = useState(false)
  // Set when the person comes from a day.
  const [day] = useState(() => dayParams(readDayQuery()))

  return (
    <>
      <PageHead title="Rezepte" sub="Die gespeicherten Rezepte.">
        <Btn onClick={() => setCreating(true)}>Neues Rezept</Btn>
      </PageHead>
      <RecipeFilters filter={filter} onChange={setFilter} />
      <LoadView load={load}>
        {(recipes) => {
          if (recipes.length === 0) return <EmptyState>Noch kein Rezept. Lege eines mit „Neues Rezept“ an.</EmptyState>
          const shown = filterRecipes(recipes, filter)
          if (shown.length === 0) return <EmptyState>Kein Rezept passt zu den Filtern.</EmptyState>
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
  const state = compatibility(recipe)
  const count = recipe.ingredients.length
  return (
    <li>
      <Card>
        <h2>
          <a href={recipeHref(recipe.id, day)}>{recipe.title}</a>
        </h2>
        <Badge tone={TONE[state]}>{COMPATIBILITY_LABEL[state]}</Badge>
        <p className="ui-sub">
          {recipe.prepTimeMins} Min. Vorbereitung · Portionen: {recipe.servings}
        </p>
        <p className="ui-sub">
          Quelle: {SOURCE_LABEL[recipe.sourceType]} · Likes: {recipe.likes.length}
        </p>
        <p className="ui-sub">{count === 1 ? '1 Zutat' : `${count} Zutaten`}</p>
      </Card>
    </li>
  )
}

export const RecipesPage = plannerPage(Recipes)
