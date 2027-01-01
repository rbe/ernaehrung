import { randomUUID } from 'node:crypto'
import { ownWordsOf } from '../../shared/ingredients.mjs'
import { isCalendarDay } from './dates.mjs'
import { PlannerError } from './errors.mjs'
import { newFoodProfile } from './starter-profiles.mjs'
import { compatibilityOf } from './views.mjs'

// The five lists of the planner. Each write changes one record (rule 4).

const PALETTE = ['#4f46e5', '#0f766e', '#b45309', '#be185d', '#15803d', '#1d4ed8']
// likes, skips, and each list of persons hold 50 ids.
const MAX_PERSONS = 50
// A model reads the found recipes, so the answer stays short.
const MAX_FOUND_RECIPES = 40
const MAX_FOUND_TAGS = 5
// The field of a record that names persons.
const PERSON_FIELDS = { profiles: 'assignedTo', trips: 'persons', flats: 'defaultOccupants' }

export const GONE = {
  persons: 'Diese Person gibt es nicht mehr.',
  profiles: 'Dieses Profil gibt es nicht mehr.',
  flats: 'Diese Wohnung gibt es nicht mehr.',
  trips: 'Diese Reise gibt es nicht mehr.',
  recipes: 'Dieses Rezept gibt es nicht mehr.',
}

export function findRecord(records, list, id, status = 404) {
  const record = records.find((r) => r.id === id)
  if (!record) throw new PlannerError(status, GONE[list])
  return record
}

function nextColor(persons) {
  const used = new Set(persons.map((p) => p.color.toLowerCase()))
  return PALETTE.find((color) => !used.has(color)) ?? PALETTE[persons.length % PALETTE.length]
}

function newPerson(input, persons) {
  if (persons.length >= MAX_PERSONS) throw new PlannerError(400, `Es sind höchstens ${MAX_PERSONS} Personen möglich.`)
  return { id: randomUUID(), color: nextColor(persons), ...input }
}

// Rule 13: null takes the link to the person of OrgMe away.
function withoutEmptyLink(record) {
  if (record.orgmePerson !== null) return record
  const unlinked = { ...record }
  delete unlinked.orgmePerson
  return unlinked
}

const CREATE = {
  persons: newPerson,
  profiles: (input) => newFoodProfile(input),
  flats: (input) => ({ id: randomUUID(), isPrimary: false, defaultOccupants: [], fridgeContents: [], ...input }),
  trips: (input) => ({ id: randomUUID(), persons: [], kitchenCapability: 'full', ...input }),
  recipes: (input) => ({
    id: randomUUID(),
    sourceType: 'userCreated',
    prepTimeMins: 15,
    cookTimeMins: 20,
    servings: 2,
    steps: [],
    tags: [],
    likes: [],
    skips: [],
    usageHistory: [],
    savedAt: new Date().toISOString(),
    ...input,
  }),
}

function trimmed(input) {
  const result = { ...input }
  for (const key of ['name', 'title']) {
    if (typeof result[key] === 'string') result[key] = result[key].trim()
  }
  return result
}

function assertTripDates(trip) {
  for (const field of ['startDate', 'endDate']) {
    if (!isCalendarDay(trip[field])) throw new PlannerError(400, `${field} ist kein Tag, den es im Kalender gibt`)
  }
  if (trip.endDate < trip.startDate) throw new PlannerError(400, 'endDate darf nicht vor startDate liegen')
}

// Checks what the schema cannot. `input` is the body, `record` the record to store.
const CHECK = {
  trips(files, input, record) {
    assertTripDates(record)
    if (input.flatId !== undefined) findRecord(files.readList('flats'), 'flats', input.flatId, 400)
  },
}

// Checks only the ids that the body contains.
function assertKnownPersons(files, list, input) {
  const ids = input[PERSON_FIELDS[list]]
  if (!ids?.length) return
  const persons = files.readList('persons')
  for (const id of ids) findRecord(persons, 'persons', id, 400)
}

// Only one flat is the primary one.
function arrange(list, records, record) {
  if (list !== 'flats' || !record.isPrimary) return records
  return records.map((other) => (other.id === record.id ? other : { ...other, isPrimary: false }))
}

function recipeAnswer(recipe, profiles, ownWords) {
  return { ...recipe, ...compatibilityOf(recipe, profiles, ownWords) }
}

// Reads the profiles and the own words before a write, so that a broken file stops the change.
function presenter(files, list) {
  if (list !== 'recipes') return (record) => record
  const profiles = files.readList('profiles')
  const ownWords = ownWordsOf(files.readList('words'))
  return (record) => recipeAnswer(record, profiles, ownWords)
}

export function listRecords(files, list) {
  return files.readList(list).map(presenter(files, list))
}

const holds = (text, term) => text.toLowerCase().includes(term)

/** The short form of each recipe whose title, tag, or ingredient holds `text`. */
export function searchRecipes(files, text) {
  const term = text.trim().toLowerCase()
  const found = listRecords(files, 'recipes').filter((recipe) =>
    [recipe.title, ...recipe.tags, ...recipe.ingredients.map(({ name }) => name)].some((part) => holds(part, term)),
  )
  return {
    total: found.length,
    recipes: found
      .slice(0, MAX_FOUND_RECIPES)
      .map(({ id, title, tags, prepTimeMins, cookTimeMins, servings, incompatibleProfileIds }) => ({
        id,
        title,
        tags: tags.slice(0, MAX_FOUND_TAGS),
        prepTimeMins,
        cookTimeMins,
        servings,
        incompatibleProfileIds,
      })),
  }
}

export function createRecord(files, list, input) {
  const records = files.readList(list)
  const record = CREATE[list](trimmed(input), records)
  CHECK[list]?.(files, input, record)
  assertKnownPersons(files, list, input)
  const present = presenter(files, list)
  files.writeList(list, arrange(list, [...records, record], record))
  return present(record)
}

export function updateRecord(files, list, id, patch) {
  const records = files.readList(list)
  const record = withoutEmptyLink({ ...findRecord(records, list, id), ...trimmed(patch) })
  CHECK[list]?.(files, patch, record)
  assertKnownPersons(files, list, patch)
  const present = presenter(files, list)
  const next = records.map((r) => (r.id === id ? record : r))
  files.writeList(list, arrange(list, next, record))
  return present(record)
}

export function deleteRecord(files, list, id) {
  const records = files.readList(list)
  findRecord(records, list, id)
  files.writeList(
    list,
    records.filter((r) => r.id !== id),
  )
}

/** Sets the vote of one person. Like and skip exclude each other, null takes both back. */
export function voteRecipe(files, recipeId, personId, vote) {
  const recipes = files.readList('recipes')
  const recipe = findRecord(recipes, 'recipes', recipeId)
  findRecord(files.readList('persons'), 'persons', personId)
  const without = (ids) => ids.filter((id) => id !== personId)
  const voted = { ...recipe, likes: without(recipe.likes), skips: without(recipe.skips) }
  if (vote === 'like') voted.likes.push(personId)
  if (vote === 'skip') voted.skips.push(personId)
  const present = presenter(files, 'recipes')
  files.writeList(
    'recipes',
    recipes.map((r) => (r.id === recipeId ? voted : r)),
  )
  return present(voted)
}

export function changeOnboarding(files, patch) {
  const state = { ...files.readOnboarding(), ...patch }
  files.writeOnboarding(state)
  return state
}
