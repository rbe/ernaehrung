import type { MealType, MergedProfile, RecipeIngredient, RecipeInput } from '../../shared/types'
import { KITCHEN_LABEL, MEAL_TYPE_LABEL } from './labels'

/** The most suggestions that one question asks for. */
export const MAX_SUGGESTIONS = 5

/** The reply of the model could not be read. The message never holds the reply. */
export class RecipeReplyError extends Error {
  constructor() {
    super('Die KI-Antwort war nicht verwertbar. Bitte erneut versuchen.')
    this.name = 'RecipeReplyError'
  }
}

const list = (items: string[]) => items.join(', ') || '-'

type SuggestQuestion = { mealType: MealType; count: number; mergedProfile: MergedProfile }

/** Holds what the profiles say and no person: neither a name nor an id. */
export function suggestPrompt({ mealType, count, mergedProfile }: SuggestQuestion): string {
  return [
    'Generate recipe suggestions as strict JSON only.',
    'Return an array of recipes with fields:',
    'title, description, prepTimeMins, cookTimeMins, servings, ingredients, steps, tags.',
    'Each ingredient entry must contain: name, quantity, unit, isOptional, substituteFor.',
    'quantity and unit are strings. Write all texts in German.',
    `Meal type: ${MEAL_TYPE_LABEL[mealType]}`,
    `Count: ${count}`,
    `Excluded ingredients: ${list(mergedProfile.excludedIngredients)}`,
    `Cuisine preferences: ${list(mergedProfile.cuisinePreferences)}`,
    `Keywords: ${list(mergedProfile.recipeSearchKeywords)}`,
    `Max prep time: ${mergedProfile.maxPrepTimeMins ?? '-'}`,
    `Kitchen capability: ${KITCHEN_LABEL[mergedProfile.kitchenCapability]}`,
    'Keep outputs concise and practical for German home cooking.',
  ].join('\n')
}

type AdaptQuestion = { title: string; ingredients: RecipeIngredient[]; excluded: string[] }

export function adaptPrompt({ title, ingredients, excluded }: AdaptQuestion): string {
  const lines = ingredients.map((each) => `- ${[each.quantity, each.unit, each.name].filter(Boolean).join(' ')}`)
  return [
    'Adapt the ingredient list as strict JSON only.',
    'Return a JSON array where each item has:',
    'name, quantity, unit, isOptional, substituteFor.',
    'quantity and unit are strings. Write all texts in German.',
    `Recipe title: ${title}`,
    `Excluded ingredients to avoid: ${list(excluded)}`,
    'Original ingredients:',
    lines.join('\n') || '-',
    'Preserve dish intent while removing excluded ingredients.',
  ].join('\n')
}

type Fields = Record<string, unknown>

const fields = (value: unknown): Fields => (typeof value === 'object' && value !== null ? (value as Fields) : {})

function replyArray(reply: string): unknown[] {
  const text = reply
    .trim()
    .replace(/^```[a-zA-Z]*\s*/, '')
    .replace(/\s*```$/, '')
  let parsed: unknown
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
function text(value: unknown, max: number): string {
  if (typeof value !== 'string') return ''
  return Array.from(value.trim()).slice(0, max).join('').trim()
}

function texts(value: unknown, maxLength: number): string[] {
  if (!Array.isArray(value)) return []
  return value
    .map((item) => text(item, maxLength))
    .filter(Boolean)
    .slice(0, 200)
}

function whole(value: unknown, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback
  return Math.min(max, Math.max(0, Math.round(value)))
}

function ingredient(value: unknown): RecipeIngredient[] {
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

const ingredientList = (value: unknown) => (Array.isArray(value) ? value.flatMap(ingredient).slice(0, 200) : [])

/** Empty without a title or an ingredient: such a suggestion is of no use. */
function suggestion(value: unknown): RecipeInput[] {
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

export function parseSuggestedRecipes(reply: string): RecipeInput[] {
  const recipes = replyArray(reply).flatMap(suggestion).slice(0, MAX_SUGGESTIONS)
  if (recipes.length === 0) throw new RecipeReplyError()
  return recipes
}

export function parseAdaptedIngredients(reply: string): RecipeIngredient[] {
  const ingredients = ingredientList(replyArray(reply))
  if (ingredients.length === 0) throw new RecipeReplyError()
  return ingredients
}
