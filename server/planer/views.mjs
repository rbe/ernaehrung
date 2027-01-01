import { ALL_CATEGORIES, allowedGroups, excludes, sameIngredient } from '../../shared/ingredients.mjs'
import { addDays } from './dates.mjs'

// What the planner computes on each request and never stores (rules 6 and 7).

const BASIC_KITCHEN_MINUTES = 30

/** For a write, two ingredients with the same normalized name are the same one (rule 4). */
export const normalize = (name) => name.toLowerCase().trim()
const union = (a, b) => [...new Set([...a, ...b])]
const inWeek = ({ weekStart, weekEnd }, date) => date >= weekStart && date <= weekEnd

export function weekOverview(week, presence, trips) {
  return {
    ...week,
    cells: presence.filter((row) => inWeek(week, row.date)),
    trips: trips.filter((trip) => trip.endDate >= week.weekStart && trip.startDate <= week.weekEnd),
  }
}

function shortest(a, b) {
  if (a == null) return b
  return b == null ? a : Math.min(a, b)
}

export function mergeProfiles(profiles) {
  const merged = {
    excludedIngredients: [],
    allowedCategories: ALL_CATEGORIES,
    cuisinePreferences: [],
    recipeSearchKeywords: [],
    maxPrepTimeMins: null,
  }
  for (const profile of profiles) {
    merged.excludedIngredients = union(merged.excludedIngredients, profile.excludedIngredients)
    merged.allowedCategories = merged.allowedCategories.filter((group) => allowedGroups(profile).includes(group))
    merged.cuisinePreferences = union(merged.cuisinePreferences, profile.cuisinePreferences)
    merged.recipeSearchKeywords = union(merged.recipeSearchKeywords, profile.recipeSearchKeywords)
    merged.maxPrepTimeMins = shortest(merged.maxPrepTimeMins, profile.maxPrepTimeMins)
  }
  return merged
}

function kitchenOf(flat, date, trips) {
  if (flat.type !== 'travel') return 'full'
  const trip = trips.find((t) => t.flatId === flat.id && date >= t.startDate && date <= t.endDate)
  return trip?.kitchenCapability ?? 'basic'
}

export function presentAt(presence, date, flatId) {
  return union(
    [],
    presence.filter((row) => row.date === date && row.flatId === flatId).map((row) => row.personId),
  )
}

export function dayDetail({ date, flat, presence, profiles, trips, plans, ownWords }) {
  const presentPersonIds = presentAt(presence, date, flat.id)
  const active = profiles.filter((p) => p.assignedTo.some((id) => presentPersonIds.includes(id)))
  const merged = mergeProfiles(active)
  const kitchenCapability = kitchenOf(flat, date, trips)
  if (kitchenCapability === 'basic') merged.maxPrepTimeMins = shortest(merged.maxPrepTimeMins, BASIC_KITCHEN_MINUTES)
  const plan = plans.find((p) => p.date === date && p.flatId === flat.id)
  return {
    date,
    flatId: flat.id,
    flatName: flat.name,
    presentPersonIds,
    mergedProfile: { personIds: presentPersonIds, ...merged, kitchenCapability },
    meals: plan?.meals ?? [],
    fridgeIngredients: flat.fridgeContents.map((item) => normalize(item.ingredient)),
    ownWords,
  }
}

function fridgeHas(flat, ingredient) {
  return flat.fridgeContents.some((item) => sameIngredient(item.ingredient, ingredient))
}

function carryType(source) {
  if (source.type === 'travel') return 'carryFromTravel'
  return source.isPrimary ? 'carryFromFlatA' : 'carryFromFlatB'
}

// Who is at the flat the day before buys, else who is there on the day.
function buyer(presence, flatId, date) {
  const at = (day) => presence.find((row) => row.flatId === flatId && row.date === day)?.personId
  return at(addDays(date, -1)) ?? at(date)
}

// Who last travels from the source flat to the flat on or before the day carries.
function carrier(presence, sourceFlatId, flatId, date) {
  return presence
    .filter((row) => row.travelOriginFlatId === sourceFlatId && row.flatId === flatId && row.date <= date)
    .sort((a, b) => a.date.localeCompare(b.date))
    .at(-1)?.personId
}

function shoppingItem(ingredient, flat, date, flats, presence) {
  const source = flats.find((other) => other.id !== flat.id && fridgeHas(other, ingredient.name))
  const assignedTo = source ? carrier(presence, source.id, flat.id, date) : buyer(presence, flat.id, date)
  return {
    ingredient: ingredient.name,
    quantity: ingredient.quantity,
    unit: ingredient.unit,
    flatId: flat.id,
    neededByDate: date,
    acquisitionType: source ? carryType(source) : 'buyFresh',
    ...(source && { sourceFlatId: source.id }),
    ...(assignedTo && { assignedTo }),
  }
}

/** `presence` and `plans` hold the months of the week. A plan counts only when somebody is at its flat that day. */
export function shoppingList({ week, flats, presence, plans }) {
  const items = plans
    .filter((plan) => inWeek(week, plan.date) && presentAt(presence, plan.date, plan.flatId).length > 0)
    .flatMap((plan) => {
      const flat = flats.find((f) => f.id === plan.flatId)
      if (!flat) return []
      return plan.meals
        .flatMap((meal) => meal.ingredients)
        .filter((ingredient) => !fridgeHas(flat, ingredient.name))
        .map((ingredient) => shoppingItem(ingredient, flat, plan.date, flats, presence))
    })
  return { ...week, items }
}

export function compatibilityOf(recipe, profiles, ownWords) {
  const conflicts = (profile) => {
    const limits = { ...profile, allowedCategories: allowedGroups(profile) }
    return recipe.ingredients.some((ingredient) => excludes(limits, ingredient.name, ownWords))
  }
  const conflicting = new Set(profiles.filter(conflicts))
  return {
    compatibleProfileIds: profiles.filter((profile) => !conflicting.has(profile)).map(({ id }) => id),
    incompatibleProfileIds: [...conflicting].map(({ id }) => id),
  }
}
