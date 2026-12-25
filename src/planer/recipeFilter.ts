import type { Recipe } from '../../shared/types'
import { wholeNumber } from './numbers'

export type Compatibility = 'full' | 'partial' | 'conflict'

export const COMPATIBILITY_LABEL: Record<Compatibility, string> = {
  full: 'Kompatibel',
  partial: 'Teilweise',
  conflict: 'Konflikt',
}

export function compatibility(recipe: Recipe): Compatibility {
  if (recipe.incompatibleProfileIds.length > 0) return 'conflict'
  if (recipe.compatibleProfileIds.length > 0) return 'full'
  return 'partial'
}

/** An empty field filters nothing. */
export type RecipeFilter = { source: string; compatibility: string; search: string; maxPrep: string }

export const NO_FILTER: RecipeFilter = { source: '', compatibility: '', search: '', maxPrep: '' }

export function filterRecipes(recipes: Recipe[], filter: RecipeFilter): Recipe[] {
  const search = filter.search.trim().toLowerCase()
  const maxPrep = wholeNumber(filter.maxPrep, Number.MAX_SAFE_INTEGER)
  return recipes.filter(
    (recipe) =>
      (!filter.source || recipe.sourceType === filter.source) &&
      (!filter.compatibility || compatibility(recipe) === filter.compatibility) &&
      (maxPrep === undefined || recipe.prepTimeMins <= maxPrep) &&
      (!search || `${recipe.title} ${recipe.tags.join(' ')}`.toLowerCase().includes(search)),
  )
}
