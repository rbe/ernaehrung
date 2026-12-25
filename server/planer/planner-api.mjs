import { requestSchemaName, responseErrors, schemaErrors } from '../../shared/validate.mjs'
import { addDays, isCalendarDay, isoWeekOf, monthOf } from './dates.mjs'
import { PlannerError } from './errors.mjs'
import { createPlannerFiles, MisfitError } from './files.mjs'
import { deletePresence, planRecipe, setMealPlan, setPresence } from './months.mjs'
import { deletePerson } from './person-removal.mjs'
import { deleteFlat, deleteTrip } from './place-removal.mjs'
import { problemText } from './problems.mjs'
import {
  changeOnboarding,
  createRecord,
  deleteRecord,
  findRecord,
  listRecords,
  updateRecord,
  voteRecipe,
} from './records.mjs'
import { seedStarterProfiles } from './starter-profiles.mjs'
import { dayDetail, shoppingList, weekOverview } from './views.mjs'

// The HTTP routes of the food planner (docs/adr/ADR-2026-12-25-qth.md).

const BASE = '/api/planer'
const MAX_BODY_BYTES = 1_000_000
const FAILED = 'Der Planer konnte die Anfrage nicht ausführen.'

const ok = (body) => ({ status: 200, body })
const created = (body) => ({ status: 201, body })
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

function getDay(files, { query }) {
  const date = requiredDay(query.get('date'), 'date')
  const flatId = query.get('flatId')
  if (!flatId) throw new PlannerError(400, 'flatId fehlt')
  const flat = findRecord(files.readList('flats'), 'flats', flatId)
  return ok(
    dayDetail({
      date,
      flat,
      presence: files.readMonth('presence', monthOf(date)),
      profiles: files.readList('profiles'),
      trips: files.readList('trips'),
      plans: files.readMonth('mealplan', monthOf(date)),
    }),
  )
}

function getShopping(files, { query }) {
  const week = isoWeekOf(requiredDay(query.get('date'), 'date'))
  return ok(
    shoppingList({
      week,
      flats: files.readList('flats'),
      // The buyer of Monday is who is there on the Sunday before.
      presence: monthsOfDays(files, 'presence', [addDays(week.weekStart, -1), week.weekStart, week.weekEnd]),
      plans: monthsOfWeek(files, 'mealplan', week),
    }),
  )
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

const day = (params) => requiredDay(params.date, 'date')

const ROUTES = {
  ...listRoutes('persons', 'persons'),
  ...listRoutes('profiles', 'profiles'),
  ...listRoutes('flats', 'flats'),
  ...listRoutes('trips', 'trips'),
  ...listRoutes('recipes', 'recipes'),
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
  [`${BASE}/onboarding`]: {
    get: (files) => ok(files.readOnboarding()),
    put: (files, { body }) => ok(changeOnboarding(files, body)),
  },
}

/** Returns each handled operation as `method path`, for the check against the OpenAPI file. */
export function plannerOperations() {
  return Object.entries(ROUTES).flatMap(([template, methods]) =>
    Object.keys(methods).map((method) => `${method} ${template}`),
  )
}

export function isPlannerPath(pathname) {
  return pathname.startsWith(`${BASE}/`)
}

function matchTemplate(template, segments) {
  const parts = template.split('/')
  if (parts.length !== segments.length) return null
  const params = {}
  for (const [index, part] of parts.entries()) {
    if (part.startsWith('{') && segments[index]) params[part.slice(1, -1)] = segments[index]
    else if (part !== segments[index]) return null
  }
  return params
}

function findRoute(pathname) {
  const segments = pathname.split('/')
  for (const [template, methods] of Object.entries(ROUTES)) {
    const params = matchTemplate(template, segments)
    if (params) return { template, methods, params }
  }
  return null
}

function decodeParams(params) {
  try {
    return Object.fromEntries(Object.entries(params).map(([key, value]) => [key, decodeURIComponent(value)]))
  } catch {
    throw new PlannerError(400, 'Die Adresse ist ungültig.')
  }
}

// A body over the limit is read to its end and dropped, so that the answer reaches the client.
function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    req.on('data', (chunk) => {
      size += chunk.length
      if (size <= MAX_BODY_BYTES) chunks.push(chunk)
      else chunks.length = 0
    })
    req.on('end', () => {
      if (size > MAX_BODY_BYTES) reject(new PlannerError(413, 'Die Anfrage ist zu groß.'))
      else resolve(Buffer.concat(chunks).toString('utf8'))
    })
    req.on('error', reject)
  })
}

// A page of another origin can send a body without a question only with another content type.
function assertJsonContent(req) {
  const [type] = String(req.headers['content-type'] ?? '').split(';')
  if (type.trim().toLowerCase() !== 'application/json') {
    throw new PlannerError(400, 'Die Anfrage muss den Inhaltstyp application/json haben.')
  }
}

async function checkedBody(req, schema) {
  const text = await readBody(req)
  assertJsonContent(req)
  let body
  try {
    body = JSON.parse(text)
  } catch {
    throw new PlannerError(400, 'Die Anfrage enthält kein gültiges JSON.')
  }
  const errors = schemaErrors(schema, body)
  if (errors) throw new PlannerError(400, problemText(errors[0]))
  return body
}

function emit(res, status, body) {
  res.statusCode = status
  res.setHeader('cache-control', 'no-store')
  res.setHeader('x-content-type-options', 'nosniff')
  if (body === undefined) {
    res.end()
    return
  }
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.end(JSON.stringify(body))
}

/**
 * Writes an answer, or 500 when it misses the contract.
 * Only the schema path and the keyword are logged: an answer holds personal data.
 */
export function sendChecked(res, method, template, { status, body }) {
  const errors = body === undefined ? null : responseErrors(method, template, status, body)
  if (!errors) {
    emit(res, status, body)
    return
  }
  const where = errors.map((e) => `${e.schemaPath} ${e.keyword}`).join('; ')
  console.error(`Planer: Antwort ${status} passt nicht zum Vertrag (${method} ${template}): ${where}`)
  emit(res, 500, { error: FAILED })
}

// The text of a foreign error can quote data or an absolute path, so only its kind and its place are logged.
// A MisfitError is our own and names only a file.
function logFailure(error) {
  if (error instanceof PlannerError) {
    console.error(`Planer: ${error.message}`)
    return
  }
  const what = error instanceof MisfitError ? error.message : (error?.code ?? error?.name ?? 'Fehler')
  const frames = String(error?.stack ?? '')
    .split('\n')
    .filter((line) => line.startsWith('    at '))
  console.error([`Planer: ${what}`, ...frames].join('\n'))
}

function errorAnswer(error) {
  const known = error instanceof PlannerError
  const status = known ? error.status : 500
  if (status >= 500) logFailure(error)
  return { status, body: { error: known ? error.message : FAILED } }
}

async function answer(files, req, route, method) {
  const params = decodeParams(route.params)
  const query = new URLSearchParams(req.url.split('#')[0].split('?').slice(1).join('?'))
  const schema = requestSchemaName(method, route.template)
  const body = schema ? await checkedBody(req, schema) : undefined
  return route.methods[method](files, { params, query, body })
}

async function handle(files, req, res) {
  const route = findRoute(req.url.split(/[?#]/)[0])
  if (!route) {
    emit(res, 404, { error: 'not-found' })
    return
  }
  const method = String(req.method).toLowerCase()
  if (!Object.hasOwn(route.methods, method)) {
    emit(res, 405, { error: 'method' })
    return
  }
  let result
  try {
    result = await answer(files, req, route, method)
  } catch (error) {
    result = errorAnswer(error)
  }
  sendChecked(res, method, route.template, result)
}

/** The planner of one folder: its request handler and its start work. */
export function createPlanner(dir) {
  const files = createPlannerFiles(dir)
  return {
    dir,
    seed: () => seedStarterProfiles(files),
    handle: (req, res) => handle(files, req, res).catch(logFailure),
  }
}
