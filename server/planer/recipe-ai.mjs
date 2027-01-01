// The three questions to the AI and what is read from its replies (docs/adr/ADR-2026-12-25-qth.md, rule 11).

const MEAL_TYPE_TEXT = { breakfast: 'Frühstück', lunch: 'Mittagessen', dinner: 'Abendessen', snack: 'Snack' }
const KITCHEN_TEXT = {
  full: 'Vollausstattung',
  basic: 'Grundausstattung (max. 30 Min.)',
  none: 'Keine Küche',
}

const GROUP_TEXT = {
  vegetables: 'Gemüse',
  fruits: 'Obst',
  grains: 'Getreide',
  legumes: 'Hülsenfrüchte',
  dairy: 'Milchprodukte',
  eggs: 'Eier',
  fish: 'Fisch',
  seafood: 'Meeresfrüchte',
  poultry: 'Geflügel',
  redMeat: 'Rotes Fleisch',
  processedMeat: 'Wurst und Schinken',
  herbsSpices: 'Kräuter und Gewürze',
  condiments: 'Soßen und Würzmittel',
  oils: 'Öle',
  sweets: 'Süßes',
  beverages: 'Getränke',
  other: 'Anderes',
}

/** The most suggestions that one question asks for. */
const MAX_SUGGESTIONS = 5

/** The reply of the model could not be read. The message never holds the reply. */
export class RecipeReplyError extends Error {
  constructor() {
    super('Die KI-Antwort war nicht verwertbar. Bitte erneut versuchen.')
    this.name = 'RecipeReplyError'
  }
}

const list = (items) => items.join(', ') || '-'
const groupsOutside = (allowed) =>
  Object.keys(GROUP_TEXT)
    .filter((group) => !allowed.includes(group))
    .map((group) => GROUP_TEXT[group])

/** Holds what the profiles say and no person: neither a name nor an id. */
export function suggestPrompt({ mealType, count, mergedProfile }) {
  return [
    'Generate recipe suggestions as strict JSON only.',
    'Return an array of recipes with fields:',
    'title, description, prepTimeMins, cookTimeMins, servings, ingredients, steps, tags.',
    'Each ingredient entry must contain: name, quantity, unit, isOptional, substituteFor.',
    'quantity and unit are strings. Write all texts in German.',
    `Meal type: ${MEAL_TYPE_TEXT[mealType]}`,
    `Count: ${count}`,
    `Excluded ingredients: ${list(mergedProfile.excludedIngredients)}`,
    `Excluded food groups: ${list(groupsOutside(mergedProfile.allowedCategories))}`,
    `Cuisine preferences: ${list(mergedProfile.cuisinePreferences)}`,
    `Keywords: ${list(mergedProfile.recipeSearchKeywords)}`,
    `Max prep time: ${mergedProfile.maxPrepTimeMins ?? '-'}`,
    `Kitchen capability: ${KITCHEN_TEXT[mergedProfile.kitchenCapability]}`,
    'Keep outputs concise and practical for German home cooking.',
  ].join('\n')
}

export function adaptPrompt({ title, ingredients, excluded, allowedCategories }) {
  const lines = ingredients.map((each) => `- ${[each.quantity, each.unit, each.name].filter(Boolean).join(' ')}`)
  return [
    'Adapt the ingredient list as strict JSON only.',
    'Return a JSON array where each item has:',
    'name, quantity, unit, isOptional, substituteFor.',
    'quantity and unit are strings. Write all texts in German.',
    `Recipe title: ${title}`,
    `Excluded ingredients to avoid: ${list(excluded)}`,
    `Excluded food groups: ${list(groupsOutside(allowedCategories))}`,
    'Original ingredients:',
    lines.join('\n') || '-',
    'Preserve dish intent while removing excluded ingredients and food groups.',
  ].join('\n')
}

/** Holds ingredient names and nothing else of the planner. */
export function wordsPrompt(names) {
  return [
    'Say to which food groups each ingredient name belongs, as strict JSON only.',
    'Return a JSON array where each item has: name, categories.',
    'name is the ingredient name as given. categories is an array with one to three of these ids:',
    ...Object.entries(GROUP_TEXT).map(([id, label]) => `- ${id}: ${label}`),
    'Leave out each name that you do not know.',
    'Ingredient names:',
    ...names.map((name) => `- ${JSON.stringify(name)}`),
  ].join('\n')
}

const fields = (value) => (typeof value === 'object' && value !== null ? value : {})

function replyArray(reply) {
  const text = reply
    .trim()
    .replace(/^```[a-zA-Z]*\s*/, '')
    .replace(/\s*```$/, '')
  let parsed
  try {
    parsed = JSON.parse(text)
  } catch {
    // The error of JSON.parse quotes the reply, so it goes no further.
    throw new RecipeReplyError()
  }
  if (!Array.isArray(parsed)) throw new RecipeReplyError()
  return parsed
}

/** A trimmed text of at most max characters, counted as the schema counts them. */
function text(value, max) {
  if (typeof value !== 'string') return ''
  return Array.from(value.trim()).slice(0, max).join('').trim()
}

function texts(value, maxLength) {
  if (!Array.isArray(value)) return []
  return value
    .map((item) => text(item, maxLength))
    .filter(Boolean)
    .slice(0, 200)
}

function whole(value, max, fallback) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback
  return Math.min(max, Math.max(0, Math.round(value)))
}

function ingredient(value) {
  const raw = fields(value)
  const name = text(raw.name, 200)
  if (!name) return []
  const amount = typeof raw.quantity === 'number' ? String(raw.quantity) : raw.quantity
  return [
    {
      name,
      quantity: text(amount, 50),
      unit: text(raw.unit, 50),
      isOptional: raw.isOptional === true,
      substituteFor: text(raw.substituteFor, 200) || undefined,
    },
  ]
}

const ingredientList = (value) => (Array.isArray(value) ? value.flatMap(ingredient).slice(0, 200) : [])

/** Empty without a title or an ingredient: such a suggestion is of no use. */
function suggestion(value) {
  const raw = fields(value)
  const title = text(raw.title, 200)
  const ingredients = ingredientList(raw.ingredients)
  if (!title || ingredients.length === 0) return []
  return [
    {
      title,
      sourceType: 'aiGenerated',
      description: text(raw.description, 5000) || undefined,
      prepTimeMins: whole(raw.prepTimeMins, 1440, 15),
      cookTimeMins: whole(raw.cookTimeMins, 1440, 20),
      servings: whole(raw.servings, 100, 2),
      ingredients,
      steps: texts(raw.steps, 5000),
      tags: texts(raw.tags, 200),
    },
  ]
}

export function parseSuggestedRecipes(reply) {
  const recipes = replyArray(reply).flatMap(suggestion).slice(0, MAX_SUGGESTIONS)
  if (recipes.length === 0) throw new RecipeReplyError()
  return recipes
}

/** Only names that were asked, each once, with the groups of the contract. */
export function parseWordSuggestions(reply, names) {
  const items = replyArray(reply).map(fields)
  const words = names.flatMap((name) => {
    const given = items.find((item) => text(item.name, 200).toLowerCase() === name.trim().toLowerCase())?.categories
    const categories = Object.keys(GROUP_TEXT).filter((group) => Array.isArray(given) && given.includes(group))
    return categories.length > 0 ? [{ name, categories }] : []
  })
  if (words.length === 0) throw new RecipeReplyError()
  return words
}

export function parseAdaptedIngredients(reply) {
  const ingredients = ingredientList(replyArray(reply))
  if (ingredients.length === 0) throw new RecipeReplyError()
  return ingredients
}
