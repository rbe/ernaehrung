import type { Meal, MealIngredient, MealType } from '../../shared/types'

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

export function ingredientMarks(name: string, excluded: string[], fridge: string[]): IngredientMarks {
  const wanted = name.toLowerCase().trim()
  return {
    excluded: wanted !== '' && excluded.some((item) => wanted.includes(item.toLowerCase().trim())),
    inFridge: fridge.includes(wanted),
  }
}
