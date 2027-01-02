import { createJsonRoutes } from '../json-routes.mjs'
import { AiServiceError, AI_FAILURE_TEXT, createAiService } from './ai-service.mjs'
import { addDays, isCalendarDay, isoWeekOf, localToday, monthOf } from './dates.mjs'
import { PlannerError } from './errors.mjs'
import { createPlannerFiles, MisfitError } from './files.mjs'
import { deleteFridgeItem, setFridgeItem } from './fridge.mjs'
import { createJobs } from './jobs.mjs'
import { changePersonLink, linkedPersons, MAX_PERSON_ID, personLinks } from './linked-persons.mjs'
import { deletePresence, planRecipe, setMealPlan, setPresence } from './months.mjs'
import { deletePerson } from './person-removal.mjs'
import { deleteFlat, deleteTrip } from './place-removal.mjs'
import {
  changeOnboarding,
  createRecord,
  deleteRecord,
  findRecord,
  listRecords,
  searchRecipes,
  updateRecord,
  voteRecipe,
} from './records.mjs'
import {
  adaptPrompt,
  parseAdaptedIngredients,
  parseSuggestedRecipes,
  parseWordSuggestions,
  RecipeReplyError,
  suggestPrompt,
  wordsPrompt,
} from './recipe-ai.mjs'
import { shoppingList } from './shopping.mjs'
import { seedStarterProfiles } from './starter-profiles.mjs'
import { deleteWord, setWord, unknownNames, wordOverview } from './words.mjs'
import { dayDetail, mergeProfiles, weekOverview } from './views.mjs'

// The HTTP routes of the food planner (docs/adr/ADR-2026-12-25-qth.md).

const BASE = '/api/planer'
const FAILED = 'Der Planer konnte die Anfrage nicht ausführen.'

const ok = (body) => ({ status: 200, body })
const created = (body) => ({ status: 201, body })
const accepted = (id) => ({ status: 202, body: { id } })
const done = () => ({ status: 204 })

function requiredDay(value, field) {
  if (value == null || value === '') throw new PlannerError(400, `${field} fehlt`)
  if (!isCalendarDay(value)) throw new PlannerError(400, `${field} muss ein Datum im Format JJJJ-MM-TT sein`)
  return value
}

// Each month of the days is read once.
function monthsOfDays(files, kind, days) {
  return [...new Set(days.map(monthOf))].flatMap((month) => files.readMonth(kind, month))
}

const monthsOfWeek = (files, kind, week) => monthsOfDays(files, kind, [week.weekStart, week.weekEnd])

function getWeek(files, { query }) {
  const week = isoWeekOf(requiredDay(query.get('date'), 'date'))
  return ok(weekOverview(week, monthsOfWeek(files, 'presence', week), files.readList('trips')))
}

function readDay(files, date, flatId) {
  const flat = findRecord(files.readList('flats'), 'flats', flatId)
  return dayDetail({
    date,
    flat,
    presence: files.readMonth('presence', monthOf(date)),
    profiles: files.readList('profiles'),
    trips: files.readList('trips'),
    plans: files.readMonth('mealplan', monthOf(date)),
    ownWords: files.readList('words'),
  })
}

function getDay(files, { query }) {
  const date = requiredDay(query.get('date'), 'date')
  const flatId = query.get('flatId')
  if (!flatId) throw new PlannerError(400, 'flatId fehlt')
  return ok(readDay(files, date, flatId))
}

/** Refuses a question that would go to another host than the page shows. Without an AI the question itself fails. */
async function assertShownReceiver(ai, shownHost) {
  const { state, host } = await ai.state()
  if (state === 'ready' && host !== shownHost)
    throw new PlannerError(
      409,
      'Die KI-Einstellungen haben sich geändert. Bitte prüfen, an wen die Anfrage geht, und erneut klicken.',
    )
}

/** Asks for recipes that fit the profiles of a day. */
async function suggestRecipes(files, { body, ai, jobs }) {
  const { mealType, count } = body
  const { presentPersonIds, mergedProfile } = readDay(files, requiredDay(body.date, 'date'), body.flatId)
  if (presentPersonIds.length === 0) throw new PlannerError(400, 'An diesem Tag ist niemand in dieser Wohnung.')
  await assertShownReceiver(ai, body.aiHost)
  const prompt = suggestPrompt({ mealType, count, mergedProfile })
  return accepted(
    jobs.start(async (signal) => ({
      recipes: parseSuggestedRecipes(await ai.ask(prompt, signal)).slice(0, count),
    })),
  )
}

/** Asks for ingredients without what the profiles that do not fit the recipe exclude. */
async function adaptRecipe(files, { body, ai, jobs }) {
  const { title, ingredients, incompatibleProfileIds } = findRecord(
    listRecords(files, 'recipes'),
    'recipes',
    body.recipeId,
  )
  const profiles = files.readList('profiles').filter((profile) => incompatibleProfileIds.includes(profile.id))
  if (profiles.length === 0) throw new PlannerError(400, 'Das Rezept passt schon zu jedem Profil.')
  const { excludedIngredients: excluded, allowedCategories } = mergeProfiles(profiles)
  await assertShownReceiver(ai, body.aiHost)
  const prompt = adaptPrompt({ title, ingredients, excluded, allowedCategories })
  return accepted(
    jobs.start(async (signal) => ({ ingredients: parseAdaptedIngredients(await ai.ask(prompt, signal)) })),
  )
}

/** Asks for the food groups of names that the word list does not know. */
async function askAboutWords(files, { body, ai, jobs }) {
  const unknown = unknownNames(files)
  if (!body.names.every((name) => unknown.includes(name)))
    throw new PlannerError(400, 'Eine dieser Zutaten ist nicht mehr unbekannt. Bitte neu laden.')
  await assertShownReceiver(ai, body.aiHost)
  const prompt = wordsPrompt(body.names)
  return accepted(
    jobs.start(async (signal) => ({ words: parseWordSuggestions(await ai.ask(prompt, signal), body.names) })),
  )
}

// The stored months from today to the end of the week, and the months of the week.
function monthsUntil(files, kind, today, days) {
  const last = monthOf(days.at(-1))
  const ahead = files.listMonths(kind).filter((month) => month >= monthOf(today) && month <= last)
  return [...new Set([...days.map(monthOf), ...ahead])].flatMap((month) => files.readMonth(kind, month))
}

function getShopping(files, { query }) {
  const week = isoWeekOf(requiredDay(query.get('date'), 'date'))
  const today = localToday()
  return ok(
    shoppingList({
      week,
      today,
      flats: files.readList('flats'),
      // The buyer of Monday is who is there on the Sunday before.
      presence: monthsUntil(files, 'presence', today, [addDays(week.weekStart, -1), week.weekStart, week.weekEnd]),
      plans: monthsUntil(files, 'mealplan', today, [week.weekStart, week.weekEnd]),
    }),
  )
}

function getLinkedPersons(files, { query }) {
  const id = query.get('id') ?? ''
  // The schema of orgmePerson counts code points too.
  if (!id || [...id].length > MAX_PERSON_ID) throw new PlannerError(400, `id muss 1 bis ${MAX_PERSON_ID} Zeichen haben`)
  return ok({ persons: linkedPersons(files.readList('persons'), id) })
}

// The lists whose records other files name.
const REMOVALS = { persons: deletePerson, flats: deleteFlat, trips: deleteTrip }

function removeRecord(files, list, id) {
  if (REMOVALS[list]) REMOVALS[list](files, id)
  else deleteRecord(files, list, id)
}

function listRoutes(list, path) {
  return {
    [`${BASE}/${path}`]: {
      get: (files) => ok(listRecords(files, list)),
      post: (files, { body }) => created(createRecord(files, list, body)),
    },
    [`${BASE}/${path}/{id}`]: {
      put: (files, { params, body }) => ok(updateRecord(files, list, params.id, body)),
      delete: (files, { params }) => {
        removeRecord(files, list, params.id)
        return done()
      },
    },
  }
}

const { [`${BASE}/recipes/{id}`]: recipeRoute, ...recipeListRoute } = listRoutes('recipes', 'recipes')

const day = (params) => requiredDay(params.date, 'date')

const ROUTES = {
  ...listRoutes('persons', 'persons'),
  ...listRoutes('profiles', 'profiles'),
  [`${BASE}/words`]: { get: (files) => ok(wordOverview(files)) },
  [`${BASE}/words/{name}`]: {
    put: (files, { params, body }) => ok(setWord(files, params.name, body)),
    delete: (files, { params }) => {
      deleteWord(files, params.name)
      return done()
    },
  },
  ...listRoutes('flats', 'flats'),
  [`${BASE}/flats/{id}/fridge/{ingredient}`]: {
    put: (files, { params, body }) => ok(setFridgeItem(files, params.id, params.ingredient, body)),
    delete: (files, { params }) => {
      deleteFridgeItem(files, params.id, params.ingredient)
      return done()
    },
  },
  ...listRoutes('trips', 'trips'),
  ...recipeListRoute,
  [`${BASE}/recipes/{id}`]: {
    get: (files, { params }) => ok(findRecord(listRecords(files, 'recipes'), 'recipes', params.id)),
    ...recipeRoute,
  },
  [`${BASE}/recipe-search`]: { get: (files, { query }) => ok(searchRecipes(files, query.get('text') ?? '')) },
  [`${BASE}/recipes/{id}/votes/{personId}`]: {
    put: (files, { params, body }) => ok(voteRecipe(files, params.id, params.personId, body.vote)),
  },
  [`${BASE}/presence/{date}/{personId}`]: {
    put: (files, { params, body }) => ok(setPresence(files, day(params), params.personId, body)),
    delete: (files, { params }) => {
      deletePresence(files, day(params), params.personId)
      return done()
    },
  },
  [`${BASE}/mealplans/{date}/{flatId}`]: {
    put: (files, { params, body }) => ok(setMealPlan(files, day(params), params.flatId, body)),
  },
  [`${BASE}/mealplans/{date}/{flatId}/meals`]: {
    post: (files, { params, body }) => created(planRecipe(files, day(params), params.flatId, body)),
  },
  [`${BASE}/week`]: { get: getWeek },
  [`${BASE}/day`]: { get: getDay },
  [`${BASE}/shopping`]: { get: getShopping },
  [`${BASE}/ai`]: { get: async (_files, { ai }) => ok(await ai.state()) },
  [`${BASE}/recipe-suggestions`]: { post: suggestRecipes },
  [`${BASE}/recipe-adaptations`]: { post: adaptRecipe },
  [`${BASE}/word-questions`]: { post: askAboutWords },
  // The common contract fixes this path for every subsystem (rule 19 of ADR-0001 of rbe/orgme-contract).
  '/persons': { get: getLinkedPersons },
  // The same for rule 21.
  '/person-links': {
    get: (files) => ok({ links: personLinks(files.readList('persons')) }),
    post: (files, { body }) => {
      changePersonLink(files, body)
      return done()
    },
  },
  // The common contract fixes this path for every subsystem (rule 4 of ADR-0001 of rbe/orgme-contract).
  '/jobs/{id}': {
    get: (_files, { params, jobs }) => ok(jobs.state(params.id)),
    delete: (_files, { params, jobs }) => {
      jobs.stop(params.id)
      return done()
    },
  },
  [`${BASE}/onboarding`]: {
    get: (files) => ok(files.readOnboarding()),
    put: (files, { body }) => ok(changeOnboarding(files, body)),
  },
}

const CONTRACT_PATHS = ['/persons', '/person-links']

export function isPlannerPath(pathname) {
  return pathname.startsWith(`${BASE}/`) || pathname.startsWith('/jobs/') || CONTRACT_PATHS.includes(pathname)
}

const api = createJsonRoutes(ROUTES, {
  name: 'Planer',
  failedText: FAILED,
  // A MisfitError is our own and names only a file.
  safeText: (error) => (error instanceof MisfitError ? error.message : null),
})

/** Each handled operation as `method path`, for the check against the OpenAPI file. */
export const plannerOperations = api.operations
export const sendChecked = api.sendChecked

/** The text that a person reads for a question that failed. The cause goes to the log. */
function questionFailure(error) {
  if (error instanceof RecipeReplyError) {
    console.error('Planer: KI-Antwort nicht verwertbar')
    return error.message
  }
  if (error instanceof AiServiceError) {
    console.error(`Planer: ${error.message}`)
    return AI_FAILURE_TEXT[error.failure]
  }
  api.logFailure(error)
  return FAILED
}

/** The planner of one folder: its request handler and its start work. */
export function createPlanner(dir, ai = createAiService()) {
  const files = createPlannerFiles(dir)
  const services = { ai, jobs: createJobs(questionFailure) }
  return {
    dir,
    seed: () => seedStarterProfiles(files),
    handle: (req, res) => api.handle(files, req, res, services),
  }
}
