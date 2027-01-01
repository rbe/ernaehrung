import { ALL_CATEGORIES, allowedGroups, excludes } from '../../shared/ingredients.mjs'

// What the planner computes on each request and never stores (rules 6 and 7).

const BASIC_KITCHEN_MINUTES = 30

/** For a write, two ingredients with the same normalized name are the same one (rule 4). */
export const normalize = (name) => name.toLowerCase().trim()
const union = (a, b) => [...new Set([...a, ...b])]
export const inWeek = ({ weekStart, weekEnd }, date) => date >= weekStart && date <= weekEnd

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
