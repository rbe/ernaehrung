import {
  analyse,
  BACK,
  blankMeal,
  LABEL,
  MIN_DIFF,
  MIN_N,
  newId,
  normalizeDay,
  normalizeDiary,
  normalizeEntry,
  onsetCounts,
  scores,
  sortEntries,
} from '../shared/diary.mjs'
import { isCalendarDay } from './planer/dates.mjs'
import { RequestError } from './request-error.mjs'
import { DiaryInputError } from './tagebuch-api.mjs'

// One meal entry or one day review of the diary at a time (docs/adr/ADR-2026-12-29-fvt.md).

// OrgMe passes at most 20,000 characters of an answer to the model.
const MAX_PAGE_CHARS = 18_000
const GONE = 'Diesen Eintrag gibt es nicht mehr.'

const isEmpty = (value) => value == null || value === '' || (Array.isArray(value) && value.length === 0)
const withoutEmpty = (record) => Object.fromEntries(Object.entries(record).filter(([, value]) => !isEmpty(value)))
const trimmed = (input) =>
  Object.fromEntries(Object.entries(input).map(([key, value]) => [key, value?.trim ? value.trim() : value]))

/** The record without its empty fields and its two time stamps, so that more records fit an answer. */
function shortRecord(record) {
  const { sym, ...fields } = withoutEmpty({ ...record, erstellt: '', geaendert: '' })
  const rated = withoutEmpty(sym ?? {})
  return { ...fields, ...(Object.keys(rated).length > 0 && { sym: rated }) }
}

/** The records from `offset` on that fit one answer, at least one. `weiter` is the next offset, or null at the end. */
function pageOf(records, offset) {
  const page = []
  let size = 0
  for (const record of records.slice(offset)) {
    size += JSON.stringify(record).length + 1
    if (page.length > 0 && size > MAX_PAGE_CHARS) break
    page.push(record)
  }
  const next = offset + page.length
  return { gesamt: records.length, weiter: next < records.length ? next : null, page }
}

function inRange({ von, bis }) {
  return ({ datum }) => (!von || datum >= von) && (!bis || datum <= bis)
}

function holdsText(entry, text) {
  const words = [entry.essen, entry.getraenke, entry.notiz, ...entry.marker.map((marker) => LABEL[marker] ?? marker)]
  return words.some((word) => word.toLowerCase().includes(text.toLowerCase()))
}

function isAsStrong(entry, strength) {
  const rated = scores(entry)
  return rated !== null && Math.max(rated.magen, rated.darm) >= strength
}

function fits(entry, { text, marker, staerke }) {
  if (text && !holdsText(entry, text)) return false
  if (marker && !entry.marker.includes(marker)) return false
  return staerke === undefined || isAsStrong(entry, staerke)
}

const readDiary = (store) => normalizeDiary(store.read().data)

/** The meal entries that fit each given filter, newest first. */
export function listMeals(store, { offset, ...filter }) {
  const meals = readDiary(store)
    .eintraege.filter(inRange(filter))
    .filter((entry) => fits(entry, filter))
    .sort((a, b) => sortEntries(b, a))
  const { page, ...rest } = pageOf(meals.map(shortRecord), offset)
  return { ...rest, eintraege: page }
}

/** The day reviews of the period, newest first. */
export function listDays(store, { offset, ...period }) {
  const days = Object.values(readDiary(store).tage)
    .filter(inRange(period))
    .sort((a, b) => b.datum.localeCompare(a.datum))
  const { page, ...rest } = pageOf(days.map(shortRecord), offset)
  return { ...rest, tage: page }
}

const rounded = (value) => Math.round(value * 100) / 100

function featureAnswer({ gruppe, label, n, magenMit, magenOhne, darmMit, darmOhne, auffaellig }) {
  const [a, b, c, d] = [magenMit, magenOhne, darmMit, darmOhne].map(rounded)
  return { gruppe, label, n, magenMit: a, magenOhne: b, darmMit: c, darmOhne: d, auffaellig }
}

/** The analysis of the page `Auswertung` for the meals of the period. */
export function analyseMeals(store, period) {
  const meals = readDiary(store).eintraege.filter(inRange(period))
  return {
    mahlzeiten: meals.length,
    bewertet: meals.filter((entry) => scores(entry) !== null).length,
    mindestMahlzeiten: MIN_N,
    mindestUnterschied: MIN_DIFF,
    merkmale: analyse(meals).map(featureAnswer),
    beginn: onsetCounts(meals).map(([zeitraum, anzahl]) => ({ zeitraum, anzahl })),
  }
}

// What the form of the page checks, too.
function checkedMeal(entry) {
  if (!isCalendarDay(entry.datum)) throw new RequestError(400, 'datum ist kein Tag, den es im Kalender gibt')
  if (!entry.essen && !entry.marker?.length) throw new RequestError(400, 'essen oder marker fehlt')
  const hasBread = entry.marker?.some((marker) => BACK.has(marker))
  return hasBread ? entry : { ...entry, backHerkunft: '', backTeig: '' }
}

/** The two reasons why the store refuses a diary, with a text for the user. Any other error stays. */
function writeProblem(error) {
  if (error instanceof DiaryInputError && error.message === 'too-large')
    return new RequestError(413, 'Das Tagebuch ist voll: Die Datei darf höchstens 5 MB groß sein')
  if (error.message === 'conflict')
    return new RequestError(409, 'Das Tagebuch wurde gerade geändert. Bitte noch einmal versuchen')
  return error
}

function change(store, revise) {
  const { data, revision } = store.read()
  try {
    store.write(revise(data), revision)
  } catch (error) {
    throw writeProblem(error)
  }
}

export function addMeal(store, input) {
  const now = new Date().toISOString()
  const blank = { ...blankMeal(), zeit: '', mahlzeit: '' }
  const fields = { ...blank, ...trimmed(input), sym: { ...blank.sym, ...input.sym } }
  const entry = checkedMeal({ ...fields, id: newId(), erstellt: now, geaendert: now })
  change(store, (data) => ({ ...data, eintraege: [...data.eintraege, entry] }))
  return shortRecord(entry)
}

/** Changes the given fields of one meal entry. A symptom that `patch.sym` does not name stays. */
export function changeMeal(store, id, patch) {
  let changed
  change(store, (data) => {
    const stored = data.eintraege.find((entry) => entry.id === id)
    if (!stored) throw new RequestError(404, GONE)
    const sym = { ...stored.sym, ...patch.sym }
    changed = checkedMeal({ ...stored, ...trimmed(patch), sym, geaendert: new Date().toISOString() })
    return { ...data, eintraege: data.eintraege.map((entry) => (entry === stored ? changed : entry)) }
  })
  return shortRecord(normalizeEntry(changed))
}

export function deleteMeal(store, id) {
  change(store, (data) => {
    const eintraege = data.eintraege.filter((entry) => entry.id !== id)
    if (eintraege.length === data.eintraege.length) throw new RequestError(404, GONE)
    return { ...data, eintraege }
  })
}

/** Changes the given fields of the review of a day, and creates the review when there is none. */
export function changeDay(store, datum, patch) {
  let changed
  change(store, (data) => {
    changed = { ...data.tage[datum], ...trimmed(patch), datum, geaendert: new Date().toISOString() }
    return { ...data, tage: { ...data.tage, [datum]: changed } }
  })
  return shortRecord(normalizeDay(datum, changed))
}
