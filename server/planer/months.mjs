import { randomUUID } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import { monthOf } from './dates.mjs'
import { PlannerError } from './errors.mjs'
import { findRecord } from './records.mjs'
import { presentAt } from './views.mjs'

// The records of one month: presence and meal plans.

const MAX_MEALS = 50

const isOf = (date, key, value) => (row) => row.date === date && row[key] === value

/** Reads each month of `kind` now, and returns the writes for the months that `revise` changes. */
export function monthChanges(files, kind, revise) {
  return files.listMonths(kind).flatMap((month) => {
    const rows = files.readMonth(kind, month)
    const next = revise(rows)
    return isDeepStrictEqual(rows, next) ? [] : [() => files.writeMonth(kind, month, next)]
  })
}

// Rule 12: a write that names an unknown record is an error. Reads the list only when the body names an id.
function assertKnown(files, list, ids) {
  const named = ids.filter((id) => id !== undefined)
  if (named.length === 0) return
  const records = files.readList(list)
  for (const id of named) findRecord(records, list, id, 400)
}

/** Puts a person at a flat on a day. It replaces the flat of that person on that day. */
export function setPresence(files, date, personId, input) {
  findRecord(files.readList('persons'), 'persons', personId)
  findRecord(files.readList('flats'), 'flats', input.flatId, 400)
  assertKnown(files, 'flats', [input.travelOriginFlatId])
  assertKnown(files, 'trips', [input.tripId])
  const rows = files.readMonth('presence', monthOf(date))
  const row = { personId, date, ...input }
  const same = isOf(date, 'personId', personId)
  files.writeMonth('presence', monthOf(date), [...rows.filter((r) => !same(r)), row])
  return row
}

export function deletePresence(files, date, personId) {
  const rows = files.readMonth('presence', monthOf(date))
  const same = isOf(date, 'personId', personId)
  if (!rows.some(same)) throw new PlannerError(404, 'An diesem Tag ist keine Anwesenheit eingetragen.')
  files.writeMonth(
    'presence',
    monthOf(date),
    rows.filter((r) => !same(r)),
  )
}

function storePlan(files, plans, plan) {
  const same = isOf(plan.date, 'flatId', plan.flatId)
  const others = plans.filter((p) => !same(p))
  files.writeMonth('mealplan', monthOf(plan.date), plan.meals.length > 0 ? [...others, plan] : others)
  return plan
}

// The usage history of a deleted recipe stays (rule 12), and so does a meal that already names it:
// the day can be saved again. A recipe id that the stored day does not hold must be known.
function assertKnownInMeals(files, meals, stored) {
  const kept = new Set(stored.map((meal) => meal.recipeId))
  assertKnown(
    files,
    'recipes',
    meals.map((meal) => meal.recipeId).filter((id) => !kept.has(id)),
  )
  assertKnown(
    files,
    'persons',
    meals.map((meal) => meal.plannedBy),
  )
}

export function setMealPlan(files, date, flatId, { meals }) {
  findRecord(files.readList('flats'), 'flats', flatId)
  const plans = files.readMonth('mealplan', monthOf(date))
  assertKnownInMeals(files, meals, plans.find(isOf(date, 'flatId', flatId))?.meals ?? [])
  return storePlan(files, plans, { date, flatId, meals })
}

function mealFromRecipe(recipe, type, plannedBy) {
  return {
    id: randomUUID(),
    type,
    name: recipe.title,
    recipeId: recipe.id,
    ingredients: recipe.ingredients.map(({ name, quantity, unit }) => ({ name, quantity, unit })),
    ...(plannedBy && { plannedBy }),
  }
}

// The plan is written first: when the second write fails, only the usage note is missing.
export function planRecipe(files, date, flatId, { recipeId, type }) {
  findRecord(files.readList('flats'), 'flats', flatId)
  const recipes = files.readList('recipes')
  const recipe = findRecord(recipes, 'recipes', recipeId, 400)
  const month = monthOf(date)
  const plans = files.readMonth('mealplan', month)
  const meals = plans.find(isOf(date, 'flatId', flatId))?.meals ?? []
  if (meals.length >= MAX_MEALS) throw new PlannerError(400, `meals darf höchstens ${MAX_MEALS} Einträge haben`)
  const [plannedBy] = presentAt(files.readMonth('presence', month), date, flatId)
  const plan = storePlan(files, plans, { date, flatId, meals: [...meals, mealFromRecipe(recipe, type, plannedBy)] })
  const used = { ...recipe, usageHistory: [...recipe.usageHistory, { date, flatId, mealType: type }] }
  files.writeList(
    'recipes',
    recipes.map((r) => (r.id === recipeId ? used : r)),
  )
  return plan
}
