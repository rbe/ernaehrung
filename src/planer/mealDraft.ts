import { excludes, sameIngredient, type OwnWordLookup } from '../../shared/ingredients.mjs'
import type { Meal, MealIngredient, MealType, MergedProfile } from '../../shared/types'

function newId(): string {
  if ('randomUUID' in crypto) return crypto.randomUUID()
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

export function emptyMeal(type: MealType, plannedBy: string | undefined): Meal {
  return { id: newId(), type, name: '', ingredients: [], plannedBy }
}

export const EMPTY_INGREDIENT: MealIngredient = { name: '', quantity: '', unit: '' }

export function hasText(ingredient: MealIngredient): boolean {
  return [ingredient.name, ingredient.quantity, ingredient.unit].some((value) => value.trim() !== '')
}

/** The meals to store: without blank ingredient rows and without meals that say nothing. */
export function mealsToStore(meals: Meal[]): Meal[] {
  return meals
    .map((meal) => ({ ...meal, ingredients: meal.ingredients.filter(hasText) }))
    .filter((meal) => (meal.name ?? '').trim() !== '' || meal.ingredients.length > 0)
}

export type IngredientMarks = { excluded: boolean; inFridge: boolean }

export function ingredientMarks(
  name: string,
  profile: MergedProfile,
  fridge: string[],
  ownWords?: OwnWordLookup,
): IngredientMarks {
  if (name.trim() === '') return { excluded: false, inFridge: false }
  return { excluded: excludes(profile, name, ownWords), inFridge: fridge.some((item) => sameIngredient(item, name)) }
}
