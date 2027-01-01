import { excludes, sameIngredient, type OwnWordLookup } from '../../shared/ingredients.mjs'
import type { Meal, MealIngredient, MealType, MergedProfile, ShoppingItem } from '../../shared/types'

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

const withoutBlankRows = (meal: Meal): Meal => ({ ...meal, ingredients: meal.ingredients.filter(hasText) })

export function isBlank(meal: Meal): boolean {
  return (meal.name ?? '').trim() === '' && !meal.ingredients.some(hasText)
}

const byId = (meals: Meal[], { id }: Meal) => meals.find((meal) => meal.id === id)

/**
 * The meals to store: without blank ingredient rows and without new meals that say nothing. A stored meal that is
 * blank now keeps what is stored, because only its button removes it.
 */
export function mealsToStore(meals: Meal[], stored: Meal[]): Meal[] {
  return meals.flatMap((meal) => {
    if (!isBlank(meal)) return [withoutBlankRows(meal)]
    return byId(stored, meal) ?? []
  })
}

const sameText = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
const sameMeal = (a: Meal, b: Meal) => sameText(withoutBlankRows(a), withoutBlankRows(b))

export const sameMeals = (a: Meal[], b: Meal[]) => sameText(a, b)

/** `theirs` with the meals that `mine` added, changed, or removed since `base`. */
export function mergedMeals(base: Meal[], mine: Meal[], theirs: Meal[]): Meal[] {
  const isChanged = (meal: Meal) => {
    const before = byId(base, meal)
    return !before || !sameMeal(meal, before)
  }
  const isRemoved = (meal: Meal) => !!byId(base, meal) && !byId(mine, meal)
  const kept = theirs
    .filter((meal) => !isRemoved(meal))
    .map((meal) => {
      const own = byId(mine, meal)
      // An equal meal stays mine, because it can have a blank row that the person just added.
      return own && (isChanged(own) || sameMeal(own, meal)) ? own : meal
    })
  return [...kept, ...mine.filter((meal) => !byId(theirs, meal) && isChanged(meal))]
}

export type IngredientMarks = {
  excluded: boolean
  inFridge: boolean
  /** What the shopping list still names for this ingredient on this day and in this flat. */
  toBuy: ShoppingItem[]
  toBring: ShoppingItem[]
}

/** What a mark depends on, apart from the name of the ingredient. */
export type MarkSources = {
  profile: MergedProfile
  fridge: string[]
  /** The rows of the shopping list for the day and the flat. */
  shopping: ShoppingItem[]
  ownWords?: OwnWordLookup
}

export function ingredientMarks(name: string, { profile, fridge, shopping, ownWords }: MarkSources): IngredientMarks {
  if (name.trim() === '') return { excluded: false, inFridge: false, toBuy: [], toBring: [] }
  const rows = shopping.filter((item) => sameIngredient(item.ingredient, name))
  return {
    excluded: excludes(profile, name, ownWords),
    inFridge: fridge.some((item) => sameIngredient(item, name)),
    toBuy: rows.filter((item) => !item.sourceFlatId),
    toBring: rows.filter((item) => item.sourceFlatId),
  }
}

/** '2 Stück + 1 kg', or '' when no row has an amount. */
export function amountsOf(rows: ShoppingItem[]): string {
  return rows
    .map(({ quantity, unit }) => `${quantity} ${unit}`.trim())
    .filter(Boolean)
    .join(' + ')
}
