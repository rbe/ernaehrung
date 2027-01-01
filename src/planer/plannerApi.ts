import type {
  AdaptedIngredients,
  AiState,
  DayDetail,
  Flat,
  FlatInput,
  FlatPatch,
  FoodProfile,
  FoodProfileInput,
  FoodProfilePatch,
  FridgeItem,
  FridgeItemInput,
  MealFromRecipe,
  MealPlan,
  MealPlanInput,
  Onboarding,
  OwnWord,
  OnboardingPatch,
  Person,
  PersonInput,
  PersonPatch,
  Presence,
  PresenceInput,
  Recipe,
  RecipeInput,
  RecipePatch,
  RecipeSuggestions,
  RecipeAdaptationRequest,
  RecipeSuggestionsRequest,
  ShoppingList,
  Vote,
  WeekOverview,
  WordOverview,
  WordQuestionsRequest,
  WordSuggestions,
} from '../../shared/types'
import { askAi } from './aiJob'
import { call, part } from './request'

/** One typed function for each operation below /api/planer/ that a page uses. */
export function createPlannerApi(apiBase: string) {
  const base = apiBase.replace(/\/+$/, '')
  const root = `${base}/api/planer`
  return {
    listPersons: () => call<Person[]>('GET', `${root}/persons`),
    createPerson: (input: PersonInput) => call<Person>('POST', `${root}/persons`, input),
    updatePerson: (id: string, patch: PersonPatch) => call<Person>('PUT', `${root}/persons/${part(id)}`, patch),
    deletePerson: (id: string) => call<void>('DELETE', `${root}/persons/${part(id)}`),

    listProfiles: () => call<FoodProfile[]>('GET', `${root}/profiles`),
    createProfile: (input: FoodProfileInput) => call<FoodProfile>('POST', `${root}/profiles`, input),
    updateProfile: (id: string, patch: FoodProfilePatch) =>
      call<FoodProfile>('PUT', `${root}/profiles/${part(id)}`, patch),
    deleteProfile: (id: string) => call<void>('DELETE', `${root}/profiles/${part(id)}`),

    listWords: () => call<WordOverview>('GET', `${root}/words`),
    setWord: (name: string, categories: OwnWord['categories']) =>
      call<OwnWord>('PUT', `${root}/words/${part(name)}`, { categories }),
    deleteWord: (name: string) => call<void>('DELETE', `${root}/words/${part(name)}`),

    listFlats: () => call<Flat[]>('GET', `${root}/flats`),
    createFlat: (input: FlatInput) => call<Flat>('POST', `${root}/flats`, input),
    updateFlat: (id: string, patch: FlatPatch) => call<Flat>('PUT', `${root}/flats/${part(id)}`, patch),
    deleteFlat: (id: string) => call<void>('DELETE', `${root}/flats/${part(id)}`),

    setFridgeItem: (flatId: string, ingredient: string, input: FridgeItemInput) =>
      call<FridgeItem>('PUT', `${root}/flats/${part(flatId)}/fridge/${part(ingredient)}`, input),
    deleteFridgeItem: (flatId: string, ingredient: string) =>
      call<void>('DELETE', `${root}/flats/${part(flatId)}/fridge/${part(ingredient)}`),

    listRecipes: () => call<Recipe[]>('GET', `${root}/recipes`),
    createRecipe: (input: RecipeInput) => call<Recipe>('POST', `${root}/recipes`, input),
    updateRecipe: (id: string, patch: RecipePatch) => call<Recipe>('PUT', `${root}/recipes/${part(id)}`, patch),
    deleteRecipe: (id: string) => call<void>('DELETE', `${root}/recipes/${part(id)}`),
    voteRecipe: (id: string, personId: string, vote: Vote['vote']) =>
      call<Recipe>('PUT', `${root}/recipes/${part(id)}/votes/${part(personId)}`, { vote }),

    getAiState: () => call<AiState>('GET', `${root}/ai`),
    suggestRecipes: async (request: RecipeSuggestionsRequest, signal: AbortSignal) => {
      const answer = await askAi(base, '/api/planer/recipe-suggestions', request, signal)
      return (answer as RecipeSuggestions).recipes
    },
    adaptRecipe: async (request: RecipeAdaptationRequest, signal: AbortSignal) => {
      const answer = await askAi(base, '/api/planer/recipe-adaptations', request, signal)
      return (answer as AdaptedIngredients).ingredients
    },
    askAboutWords: async (request: WordQuestionsRequest, signal: AbortSignal) => {
      const answer = await askAi(base, '/api/planer/word-questions', request, signal)
      return (answer as WordSuggestions).words
    },

    setPresence: (date: string, personId: string, input: PresenceInput) =>
      call<Presence>('PUT', `${root}/presence/${part(date)}/${part(personId)}`, input),
    deletePresence: (date: string, personId: string) =>
      call<void>('DELETE', `${root}/presence/${part(date)}/${part(personId)}`),

    setMealPlan: (date: string, flatId: string, plan: MealPlanInput) =>
      call<MealPlan>('PUT', `${root}/mealplans/${part(date)}/${part(flatId)}`, plan),
    planRecipe: (date: string, flatId: string, meal: MealFromRecipe) =>
      call<MealPlan>('POST', `${root}/mealplans/${part(date)}/${part(flatId)}/meals`, meal),

    getWeek: (date: string) => call<WeekOverview>('GET', `${root}/week?date=${part(date)}`),
    getDay: (date: string, flatId: string) =>
      call<DayDetail>('GET', `${root}/day?date=${part(date)}&flatId=${part(flatId)}`),
    getShoppingList: (date: string) => call<ShoppingList>('GET', `${root}/shopping?date=${part(date)}`),

    getOnboarding: () => call<Onboarding>('GET', `${root}/onboarding`),
    updateOnboarding: (patch: OnboardingPatch) => call<Onboarding>('PUT', `${root}/onboarding`, patch),
  }
}

export type PlannerApi = ReturnType<typeof createPlannerApi>
