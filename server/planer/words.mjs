import { isKnown, ownWordsOf, sameIngredient } from '../../shared/ingredients.mjs'
import { schemaErrors } from '../../shared/validate.mjs'
import { PlannerError } from './errors.mjs'
import { problemText } from './problems.mjs'

// The own words: names that the word list does not know, or not fully, with the food groups that the owner gave them
// (rule 13). Names that mean the same food are one own word, so that two forms never hold different groups.

const MAX_WORDS = 1000

const byName = (a, b) => a.localeCompare(b, 'de')

/** The ingredient names of the recipes that hold no known word, each food once. */
export function unknownNames(files) {
  const ownWords = ownWordsOf(files.readList('words'))
  const names = files.readList('recipes').flatMap((recipe) => recipe.ingredients.map(({ name }) => name.trim()))
  const unknown = [...new Set(names)].filter((name) => name !== '' && !isKnown(name, ownWords))
  const isFirstOfItsFood = (name, at) => unknown.findIndex((other) => sameIngredient(other, name)) === at
  return unknown.filter(isFirstOfItsFood).sort(byName)
}

export function wordOverview(files) {
  const own = files.readList('words').sort((a, b) => byName(a.name, b.name))
  return { own, unknown: unknownNames(files) }
}

function checkedWord(name, input) {
  const word = { name: name.trim(), ...input }
  const errors = schemaErrors('OwnWord', word)
  if (errors) throw new PlannerError(400, problemText(errors[0]))
  return word
}

/** Stores the groups of a name. It replaces the own word of the same food. */
export function setWord(files, name, input) {
  const word = checkedWord(name, input)
  const others = files.readList('words').filter((stored) => !sameIngredient(stored.name, word.name))
  if (others.length >= MAX_WORDS)
    throw new PlannerError(400, `Es sind höchstens ${MAX_WORDS} eigene Zutaten möglich. Lösche zuerst eine.`)
  files.writeList('words', [...others, word])
  return word
}

export function deleteWord(files, name) {
  const words = files.readList('words')
  const others = words.filter((stored) => !sameIngredient(stored.name, name))
  if (others.length === words.length) throw new PlannerError(404, 'Diese eigene Zutat gibt es nicht mehr.')
  files.writeList('words', others)
}
