import type {
  DayDetail,
  Flat,
  FlatInput,
  FlatPatch,
  FoodProfile,
  FoodProfileInput,
  FoodProfilePatch,
  MealFromRecipe,
  MealPlan,
  MealPlanInput,
  Onboarding,
  OnboardingPatch,
  Person,
  PersonInput,
  PersonPatch,
  Presence,
  PresenceInput,
  Recipe,
  RecipeInput,
  RecipePatch,
  ShoppingList,
  Vote,
  WeekOverview,
} from '../../shared/types'

/** A failed call. The message is German and can be shown as it is. */
export class ApiProblem extends Error {
  readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiProblem'
    this.status = status
  }
}

const NO_ANSWER = 'Der Server antwortet nicht.'

async function problemOf(response: Response): Promise<ApiProblem> {
  const body: unknown = await response.json().catch(() => null)
  const text = (body as { error?: unknown } | null)?.error
  const message = typeof text === 'string' && text ? text : `Der Server meldet den Fehler ${response.status}.`
  return new ApiProblem(message, response.status)
}

async function send(url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, init)
  } catch {
    throw new ApiProblem(NO_ANSWER, 0)
  }
}

async function call<T>(method: string, url: string, body?: unknown): Promise<T> {
  const init: RequestInit = { method, cache: 'no-store' }
  if (body !== undefined) {
    init.headers = { 'content-type': 'application/json' }
    init.body = JSON.stringify(body)
  }
  const response = await send(url, init)
  if (!response.ok) throw await problemOf(response)
  if (response.status === 204) return undefined as T
  return (await response.json()) as T
}

const part = encodeURIComponent

/** One typed function for each operation below /api/planer/ that a page uses. */
export function createPlannerApi(apiBase: string) {
  const root = `${apiBase.replace(/\/+$/, '')}/api/planer`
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

    listFlats: () => call<Flat[]>('GET', `${root}/flats`),
    createFlat: (input: FlatInput) => call<Flat>('POST', `${root}/flats`, input),
    updateFlat: (id: string, patch: FlatPatch) => call<Flat>('PUT', `${root}/flats/${part(id)}`, patch),
    deleteFlat: (id: string) => call<void>('DELETE', `${root}/flats/${part(id)}`),

    listRecipes: () => call<Recipe[]>('GET', `${root}/recipes`),
    createRecipe: (input: RecipeInput) => call<Recipe>('POST', `${root}/recipes`, input),
    updateRecipe: (id: string, patch: RecipePatch) => call<Recipe>('PUT', `${root}/recipes/${part(id)}`, patch),
    deleteRecipe: (id: string) => call<void>('DELETE', `${root}/recipes/${part(id)}`),
    voteRecipe: (id: string, personId: string, vote: Vote['vote']) =>
      call<Recipe>('PUT', `${root}/recipes/${part(id)}/votes/${part(personId)}`, { vote }),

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
