import { LABEL } from '../shared/diary.mjs'
import { addMeal, analyseMeals, changeDay, changeMeal, deleteMeal, listDays, listMeals } from './diary-records.mjs'
import { createJsonRoutes } from './json-routes.mjs'
import { isCalendarDay } from './planer/dates.mjs'
import { RequestError } from './request-error.mjs'

// The routes that read and change single records of the diary, for an assistant (docs/adr/ADR-2026-12-29-fvt.md).
// The page reads and writes the whole diary with /api/tagebuch.

const BASE = '/api/tagebuch'

function checkedDay(value, field) {
  if (!isCalendarDay(value)) throw new RequestError(400, `${field} muss ein Datum im Format JJJJ-MM-TT sein`)
  return value
}

const optionalDay = (query, field) => (query.has(field) ? checkedDay(query.get(field), field) : undefined)

function wholeNumber(query, field, { min, max }) {
  if (!query.has(field)) return undefined
  const text = query.get(field)
  const value = Number(text)
  if (!/^\d+$/.test(text) || value < min || value > max)
    throw new RequestError(400, `${field} muss eine ganze Zahl von ${min} bis ${max} sein`)
  return value
}

function optionalMarker(query) {
  const marker = query.get('marker') ?? undefined
  if (marker !== undefined && !Object.hasOwn(LABEL, marker))
    throw new RequestError(400, `marker muss einer dieser Werte sein: ${Object.keys(LABEL).join(', ')}`)
  return marker
}

const periodOf = (query) => ({ von: optionalDay(query, 'von'), bis: optionalDay(query, 'bis') })
const offsetOf = (query) => wholeNumber(query, 'offset', { min: 0, max: 1_000_000 }) ?? 0

const mealFilterOf = (query) => ({
  ...periodOf(query),
  text: query.get('text') ?? undefined,
  marker: optionalMarker(query),
  staerke: wholeNumber(query, 'staerke', { min: 0, max: 3 }),
  offset: offsetOf(query),
})

const ok = (body) => ({ status: 200, body })

const api = createJsonRoutes(
  {
    [`${BASE}/mahlzeiten`]: {
      get: (store, { query }) => ok(listMeals(store, mealFilterOf(query))),
      post: (store, { body }) => ({ status: 201, body: addMeal(store, body) }),
    },
    [`${BASE}/mahlzeiten/{id}`]: {
      put: (store, { params, body }) => ok(changeMeal(store, params.id, body)),
      delete: (store, { params }) => {
        deleteMeal(store, params.id)
        return { status: 204 }
      },
    },
    [`${BASE}/tage`]: {
      get: (store, { query }) => ok(listDays(store, { ...periodOf(query), offset: offsetOf(query) })),
    },
    [`${BASE}/tage/{datum}`]: {
      put: (store, { params, body }) => ok(changeDay(store, checkedDay(params.datum, 'datum'), body)),
    },
    [`${BASE}/auswertung`]: { get: (store, { query }) => ok(analyseMeals(store, periodOf(query))) },
  },
  { name: 'Tagebuch', failedText: 'Das Tagebuch konnte die Anfrage nicht ausführen.' },
)

export const diaryOperations = api.operations
export const isDiaryRoute = (pathname) => pathname.startsWith(`${BASE}/`)
export const handleDiaryRoute = (req, res, store) => api.handle(store, req, res)
