import { ALL_CATEGORIES } from '../../shared/ingredients.mjs'
import type { ShellPerson } from '@rbe/orgme-contract'
import type { AiState, DayDetail, Flat, FoodProfile, Person, Recipe } from '../../shared/types'

export const ANNA: Person = { id: 'p1', name: 'Anna', color: '#4f46e5' }
export const BEN: Person = { id: 'p2', name: 'Ben', color: '#0f766e' }

/** An invented person of OrgMe. */
export const shellPerson = (name: string): ShellPerson => ({ id: `id-${name}`, name, href: `/entity/id-${name}` })

export const HOME: Flat = {
  id: 'f1',
  name: 'Wohnung A',
  type: 'home',
  isPrimary: true,
  defaultOccupants: [],
  fridgeContents: [],
}

export const PROFILE: FoodProfile = {
  id: 'prof1',
  name: 'Vegetarisch',
  tags: [],
  allowedCategories: [],
  excludedIngredients: ['Fleisch'],
  assignedTo: [],
  recipeSearchKeywords: [],
  cuisinePreferences: [],
  complexityRange: 2,
  maxPrepTimeMins: null,
  isDefault: false,
}

export const RECIPE: Recipe = {
  id: 'r1',
  title: 'Reispfanne',
  sourceType: 'userCreated',
  prepTimeMins: 10,
  cookTimeMins: 20,
  servings: 2,
  ingredients: [
    { name: 'Reis', quantity: '200', unit: 'g' },
    { name: 'Paprika', quantity: '1', unit: 'Stk' },
  ],
  steps: [],
  tags: [],
  savedAt: '2026-01-01T00:00:00.000Z',
  likes: [],
  skips: [],
  usageHistory: [],
  compatibleProfileIds: [],
  incompatibleProfileIds: [],
}

export const DAY: DayDetail = {
  date: '2026-12-25',
  flatId: 'f1',
  flatName: 'Wohnung A',
  presentPersonIds: ['p1'],
  mergedProfile: {
    personIds: ['p1'],
    excludedIngredients: ['Fleisch'],
    allowedCategories: ALL_CATEGORIES,
    cuisinePreferences: [],
    recipeSearchKeywords: [],
    maxPrepTimeMins: null,
    kitchenCapability: 'full',
  },
  meals: [],
  fridgeIngredients: ['butter'],
}

export const LOCAL_AI: AiState = {
  state: 'ready',
  provider: 'ollama',
  model: 'llama3',
  host: 'localhost:11434',
  external: false,
}

export const noAi = (state: AiState['state']): AiState => ({
  state,
  provider: null,
  model: null,
  host: null,
  external: false,
})

/** The answer of GET /jobs/j1 in one state. */
export const job = (state: string, more: object = {}) => ({
  id: 'j1',
  state,
  progress: null,
  result: null,
  error: null,
  ...more,
})
