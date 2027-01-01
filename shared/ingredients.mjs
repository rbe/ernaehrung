// What an ingredient name means: which foods it holds, whether a profile excludes it, and whether two names are
// the same food (docs/adr/ADR-2026-12-25-qth.md, rule 13). Nothing here reads a file or asks an AI.

import { ALL_CATEGORIES, KINDS, PLANT_BASES, SYNONYMS } from './foods.mjs'

export { ALL_CATEGORIES }

const MIN_PART = 3
const MAX_REMEMBERED = 2000

/** Lower case, without accents and umlaut dots, so that `Äpfel` holds `Apfel`. */
const fold = (text) => text.toLowerCase().replaceAll('ß', 'ss').normalize('NFD').replace(/\p{M}/gu, '')

/** `Bio-Milch (frisch)` as ['biomilch', 'frisch']. */
const tokensOf = (name) =>
  fold(name)
    .replace(/(\p{L})-(?=\p{L})/gu, '$1')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)

const IRREGULAR = { eier: 'ei', eiern: 'ei', huhner: 'huhn', blatter: 'blatt', lammer: 'lamm', cashews: 'cashew' }

/** One form for singular and plural. It is no German word: `tomat` for Tomate and Tomaten. */
function stem(token) {
  if (IRREGULAR[token]) return IRREGULAR[token]
  const cut = token.replace(/(en|(?<=[lr])n|e|(?<=[aio])s)$/, '')
  return cut.length >= MIN_PART ? cut : token
}

// The words, each with its kind. The longest word stands first, because it hides the shorter ones inside it.
const byId = new Map(KINDS.map((kind) => [kind.id, kind]))

function withWiderKinds(id) {
  const { within = [] } = byId.get(id)
  return new Set([id, ...within.flatMap((wider) => [...withWiderKinds(wider)])])
}

const WEAK_WORDS = new Set(KINDS.flatMap(({ weak = [] }) => weak))
const oneWordNames = ({ names }) => names.filter((name) => !/\s/.test(name) && !WEAK_WORDS.has(name.toLowerCase()))
const entry = (kind, weak) => (word) => ({
  word: fold(word),
  category: kind.category,
  kinds: withWiderKinds(kind.id),
  weak,
})
const WORDS = KINDS.flatMap((kind) => [
  ...[...kind.words, ...oneWordNames(kind)].map(entry(kind, false)),
  ...(kind.weak ?? []).map(entry(kind, true)),
]).sort((a, b) => b.word.length - a.word.length)

const phraseKey = (text) => tokensOf(text).map(stem).join(' ')
const KIND_OF_NAME = new Map(KINDS.flatMap((kind) => kind.names.map((name) => [phraseKey(name), kind.id])))

// The last one is Öl, as in Sesamöl.
const ENDINGS = new Set(['', 'e', 'n', 'en', 'er', 'ern', 's', 'es', 'ol'])

/**
 * Where `word` stands in `token` as a part of a German compound, or -1. What is left before and after it is empty,
 * an ending, or another word, so that `lamm` is no part of `flammkuchen`. A short word must be the whole token.
 */
function positionIn(token, word) {
  if (word.length < MIN_PART + 1) return token.startsWith(word) && ENDINGS.has(token.slice(word.length)) ? 0 : -1
  for (let at = token.indexOf(word); at >= 0; at = token.indexOf(word, at + 1)) {
    const rest = token.slice(at + word.length)
    if ((at === 0 || at >= MIN_PART) && (ENDINGS.has(rest) || rest.length >= MIN_PART)) return at
  }
  return -1
}

/** The known words in a token, from left to right. A longer word hides what is inside it. */
function foodsInToken(token) {
  const found = []
  for (const candidate of WORDS) {
    const start = positionIn(token, candidate.word)
    const end = start + candidate.word.length
    if (start >= 0 && !found.some((other) => start < other.end && end > other.start))
      found.push({ ...candidate, start, end })
  }
  return found.sort((a, b) => a.start - b.start)
}

const foldedBases = PLANT_BASES.map(({ bases, foods }) => ({ bases: bases.map(fold), foods: foods.map(fold) }))

/** True for the milk of Hafermilch. `before` is the text in front of the food. */
const isPlantBased = (before, { word }) =>
  foldedBases.some(({ bases, foods }) => foods.includes(word) && bases.some((base) => before.endsWith(base)))

const FREE_OF = /^(\p{L}{2,}?)frei(e|er|es|en|em)?$/u
const WITHOUT = /^(ohne|kein|keine)$/
const VEGAN = /^(vegan|pflanzlich|veggie)(e|er|es|en|em)?$/
const VEGETARIAN = /^vegetarisch(e|er|es|en|em)?$/
const ANIMAL_KINDS = ['meat', 'fish', 'seafood', 'dairy', 'eggs', 'honey']
const MEAT_AND_FISH = ['meat', 'fish', 'seafood']

const kindOfName = (text) => KIND_OF_NAME.get(phraseKey(text))

/** What a name says that it does not hold, such as `laktose` in `laktosefreie Milch`, and the other tokens. */
function splitAbsent(tokens) {
  const absent = []
  const present = tokens.filter((token, at) => {
    const free = FREE_OF.exec(token)
    if (free) absent.push(free[1])
    else if (at > 0 && WITHOUT.test(tokens[at - 1])) absent.push(token)
    else return !WITHOUT.test(token)
    return false
  })
  return { absent, present }
}

/** True when `other` stands before a weak food and names it: Lachsfilet and `Lachs Filet` are no meat. */
function saysWhatItIs(other, weak) {
  if (other.weak) return false
  if (other.token === weak.token) return other.start < weak.start
  return other.token === weak.token - 1 && MEAT_AND_FISH.some((kind) => other.kinds.has(kind))
}

function foodsInTokens(tokens) {
  const foods = []
  tokens.forEach((token, at) => {
    const previous = tokens[at - 1] ?? ''
    for (const food of foodsInToken(token)) {
      const before = food.start > 0 ? token.slice(0, food.start) : previous
      if (isPlantBased(before, food)) continue
      foods.push({ ...food, token: at })
    }
  })
  return foods.filter((food) => !food.weak || !foods.some((other) => saysWhatItIs(other, food)))
}

function analyse(name) {
  const { absent, present } = splitAbsent(tokensOf(name))
  const without = [
    ...(present.some((token) => VEGAN.test(token)) ? ANIMAL_KINDS : []),
    ...(present.some((token) => VEGETARIAN.test(token)) ? MEAT_AND_FISH : []),
  ]
  const foods = foodsInTokens(present).filter((food) => !without.some((kind) => food.kinds.has(kind)))
  const absentKinds = new Set(absent.map(kindOfName).filter(Boolean))
  return {
    tokens: present,
    kinds: new Set(foods.flatMap((food) => [...food.kinds]).filter((kind) => !absentKinds.has(kind))),
    groups: new Set(foods.map((food) => food.category)),
  }
}

/** Remembers the answers of a pure function, and forgets them all when there are too many. */
function remembered(compute) {
  const answers = new Map()
  return (text) => {
    if (!answers.has(text)) {
      if (answers.size >= MAX_REMEMBERED) answers.clear()
      answers.set(text, compute(text))
    }
    return answers.get(text)
  }
}

const meaningOf = remembered(analyse)

const SYNONYMS_OF = new Map(
  SYNONYMS.flatMap((same) => {
    const stems = same.map((word) => stem(fold(word)))
    return stems.map((word) => [word, stems])
  }),
)

/**
 * True when `word` is a part of the token. A known word that ends with it is another food: Süßkartoffel is no
 * Kartoffel. A known word that starts with it holds it: Kokosmilch holds Kokos.
 */
function holdsWord(token, word) {
  const at = positionIn(token, word)
  if (at < 0) return false
  const end = at + word.length
  return !foodsInToken(token).some((food) => food.start < at && food.end >= end)
}

const wordsOf = (text) => tokensOf(text).map((token) => SYNONYMS_OF.get(stem(token)) ?? [stem(token)])

/** `Fisch und Meeresfrüchte` excludes both. */
const termsOf = remembered((term) =>
  term
    .split(/\s+(?:und|oder)\s+|[/&+]/i)
    .map((part) => ({ kind: kindOfName(part), words: wordsOf(part) }))
    .filter(({ words }) => words.length > 0),
)

function isExcludedBy(name, term) {
  const { tokens, kinds } = meaningOf(name)
  const holdsOneOf = (same) => tokens.some((token) => same.some((word) => holdsWord(token, word)))
  return termsOf(term).some(({ kind, words }) => (kind ? kinds.has(kind) : words.every(holdsOneOf)))
}

/** The food groups in a name, as the categories of the contract. Empty for a name that is not known. */
export function foodGroupsOf(name) {
  return [...meaningOf(name).groups]
}

/** The food groups that a profile allows. A profile without a list allows each one. */
export function allowedGroups({ allowedCategories }) {
  return allowedCategories.length === 0 ? ALL_CATEGORIES : allowedCategories
}

/** True when the name holds an excluded ingredient, or a food of a group that is not in `allowedCategories`. */
export function excludes({ excludedIngredients, allowedCategories }, name) {
  return (
    excludedIngredients.some((term) => isExcludedBy(name, term)) ||
    foodGroupsOf(name).some((group) => !allowedCategories.includes(group))
  )
}

// Words that say nothing about which food it is.
const DESCRIPTION = /^(frisch|bio|klein|gross|mittelgross|reif)(e|er|es|en|em)?$/
// Words about the work in the kitchen. They say nothing only behind a comma: `gehackte Tomaten` are another food.
const PREPARATION =
  /^(fein|grob|gehackt|gewurfelt|gerieben|geschnitten|gehobelt|gepresst|geschalt|entkernt|halbiert)(e|er|es|en|em)?$/

const namedTokens = (text, noise) =>
  tokensOf(text)
    .filter((token) => !noise.some((pattern) => pattern.test(token)))
    .map((token) => token.replace(/^bio(?=\p{L}{2})/u, ''))

const foodKey = remembered((name) => {
  const [head, ...tail] = name.split(/[,(]/)
  const tokens = [...namedTokens(head, [DESCRIPTION]), ...namedTokens(tail.join(' '), [DESCRIPTION, PREPARATION])]
  return (
    tokens
      .map(stem)
      .map((word) => SYNONYMS_OF.get(word)?.[0] ?? word)
      .join(' ') || fold(name).trim()
  )
})

/** True when two names mean the same food: `Ei` and `Eier`, `Möhren` and `Karotte`. In doubt it is false. */
export function sameIngredient(a, b) {
  return foodKey(a) === foodKey(b)
}
