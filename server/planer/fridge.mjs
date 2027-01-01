import { schemaErrors } from '../../shared/validate.mjs'
import { isCalendarDay } from './dates.mjs'
import { PlannerError } from './errors.mjs'
import { problemText } from './problems.mjs'
import { findRecord } from './records.mjs'
import { normalize } from './views.mjs'

// The ingredients in the fridge of a flat. Each write changes one ingredient (rule 4).

const MAX_ITEMS = 500

const isOf = (ingredient) => (item) => normalize(item.ingredient) === normalize(ingredient)

function checkedItem(ingredient, input) {
  const item = { ingredient: ingredient.trim(), ...input }
  const errors = schemaErrors('FridgeItem', item)
  if (errors) throw new PlannerError(400, problemText(errors[0]))
  if (input.expiresAt !== undefined && !isCalendarDay(input.expiresAt))
    throw new PlannerError(400, 'expiresAt muss ein Tag zwischen 1900 und 2999 sein, den es im Kalender gibt')
  return item
}

function writeFridge(files, flats, flat, fridgeContents) {
  files.writeList(
    'flats',
    flats.map((other) => (other === flat ? { ...flat, fridgeContents } : other)),
  )
}

/** Puts an ingredient into the fridge. It replaces the ingredient of the same name and keeps the day it was added. */
export function setFridgeItem(files, flatId, ingredient, input) {
  const item = checkedItem(ingredient, input)
  const flats = files.readList('flats')
  const flat = findRecord(flats, 'flats', flatId)
  const same = isOf(ingredient)
  const others = flat.fridgeContents.filter((stored) => !same(stored))
  if (others.length >= MAX_ITEMS)
    throw new PlannerError(400, `Ein Kühlschrank fasst höchstens ${MAX_ITEMS} Zutaten. Entferne zuerst eine.`)
  const addedAt = flat.fridgeContents.find(same)?.addedAt
  const stored = { ...item, ...(addedAt !== undefined && { addedAt }) }
  writeFridge(files, flats, flat, [...others, stored])
  return stored
}

export function deleteFridgeItem(files, flatId, ingredient) {
  checkedItem(ingredient, {})
  const flats = files.readList('flats')
  const flat = findRecord(flats, 'flats', flatId)
  const same = isOf(ingredient)
  if (!flat.fridgeContents.some(same)) throw new PlannerError(404, 'Diese Zutat ist nicht mehr im Kühlschrank.')
  writeFridge(
    files,
    flats,
    flat,
    flat.fridgeContents.filter((stored) => !same(stored)),
  )
}
