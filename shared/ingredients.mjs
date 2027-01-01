// What an ingredient name means: which foods it holds, whether a profile excludes it, and whether two names are
// the same food (docs/adr/ADR-2026-12-25-qth.md, rule 14). Nothing here reads a file or asks an AI.

import { ALL_CATEGORIES, FALSE_ENDS, FALSE_STARTS, KINDS, PLANT_BASES, SYNONYMS, WHOLE_WORDS } from './foods.mjs'

export { ALL_CATEGORIES }

const MIN_PART = 3
// More than the names of a large recipe library, so that a second request computes nothing again.
const MAX_REMEMBERED = 20000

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

/** Lower case, without accents and umlaut dots, so that `Äpfel` holds `Apfel`. */
const fold = (text) => text.toLowerCase().replaceAll('ß', 'ss').normalize('NFD').replace(/\p{M}/gu, '')

// How a food is cooked, and no roast (`Braten`): angebratene Zwiebeln.
const FRIED = /^\p{L}*gebraten(e|er|es|en|em)?$/u

/** `Soja-Milch (frisch)` as ['sojamilch', 'frisch'], and `H-Milch` as ['h', 'milch']. */
const tokensOf = (name) =>
  fold(name)
    .replace(/(?<=\p{L}{4})-(?=\p{L})/gu, '')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)

const IRREGULAR = new Map([
  ['eier', 'ei'],
  ['eiern', 'ei'],
  ['huhner', 'huhn'],
  ['blatter', 'blatt'],
  ['lammer', 'lamm'],
  ['cashews', 'cashew'],
  ['shrimps', 'shrimp'],
  ['pizzen', 'pizza'],
  ['rinder', 'rind'],
  ['kalber', 'kalb'],
  ['crepes', 'crep'],
  ['brioches', 'brioch'],
  // These are no singular or plural of Kirschen, Kohl, Rüben, and Rind.
  ['kirsch', 'kirschwasser'],
  ['kohle', 'kohle'],
  ['rub', 'rubs'],
  ['rinde', 'rinde'],
])

// The `s` belongs to these words and is no plural.
const ENDS_WITH_S = /(keks|klops|schnaps)$/

/** One form for singular and plural. It is no German word: `tomat` for Tomate and Tomaten. */
function stem(token) {
  if (IRREGULAR.has(token)) return IRREGULAR.get(token)
  if (ENDS_WITH_S.test(token)) return token
  const cut = token
    .replace(/eier$/, 'ei')
    .replace(/(?<=bi)sse$/, 's')
    .replace(/(en|(?<=[lr])(?<!ker)n|e|(?<=[aio]|\p{L}{3}[dgklnpt]|ee)s)$/u, '')
  return cut.length >= MIN_PART ? cut : token
}

// The words, each with its kind. The longest word stands first, because it hides the shorter ones inside it.
const byId = new Map(KINDS.map((kind) => [kind.id, kind]))

function withWiderKinds(id) {
  const { within = [] } = byId.get(id)
  return new Set([id, ...within.flatMap((wider) => [...withWiderKinds(wider)])])
}

// A name that another kind lists, such as Wurst, means what that kind says.
const LISTED_WORDS = new Set(KINDS.flatMap((kind) => [...kind.words, ...(kind.weak ?? [])]))
const oneWordNames = ({ names }) => names.filter((name) => !/\s/.test(name) && !LISTED_WORDS.has(name.toLowerCase()))
const entry = (kind, weak) => (word) => ({
  word: fold(word),
  kinds: [...withWiderKinds(kind.id)],
  assumed: kind.assumed ?? [],
  weak,
})
const WORDS = KINDS.flatMap((kind) => [
  ...[...kind.words, ...oneWordNames(kind)].map(entry(kind, false)),
  ...(kind.weak ?? []).map(entry(kind, true)),
]).sort((a, b) => b.word.length - a.word.length)

const phraseKey = (text) => tokensOf(text).map(stem).join(' ')
const KIND_OF_NAME = new Map(KINDS.flatMap((kind) => kind.names.map((name) => [phraseKey(name), kind.id])))

// The word is also found before Öl, as in Distelöl, and in a small form, as in Würstchen.
const ENDINGS = new Set(['', 'e', 'n', 'en', 'er', 'ern', 's', 'es', 'ol', 'chen'])

// Mangoeis and Himbeereis, and not Basmatireis.
const BERRY_ICE = /beereis$/
const ICE_CREAM = /(\p{L}{2}[^rw]|beer)eis$/u
const wholeWords = new Set(WHOLE_WORDS.map(fold))

/**
 * Where `word` stands in `token` as a part of a German compound, or -1. What is left before and after it is empty,
 * an ending, or another word, so that `lamm` is no part of `flammkuchen`. A short word must be the whole token.
 */
function positionIn(token, word) {
  if (word === 'eis' && ICE_CREAM.test(token)) return token.length - word.length
  if (word === 'reis' && BERRY_ICE.test(token)) return -1
  if (word.length < MIN_PART + 1) return token.startsWith(word) && ENDINGS.has(token.slice(word.length)) ? 0 : -1
  for (let at = token.indexOf(word); at >= 0; at = token.indexOf(word, at + 1)) {
    const rest = token.slice(at + word.length)
    if ((at === 0 || at >= MIN_PART) && (ENDINGS.has(rest) || rest.length >= MIN_PART)) return at
  }
  return -1
}

/** The known words in a token, from left to right. A longer word hides what is inside it. */
const foodsInToken = remembered((token) => {
  const found = []
  for (const candidate of WORDS) {
    if (wholeWords.has(candidate.word) && stem(token) !== stem(candidate.word)) continue
    const start = positionIn(token, candidate.word)
    const end = start + candidate.word.length
    if (start >= 0 && !found.some((other) => start < other.end && end > other.start))
      found.push({ ...candidate, start, end })
  }
  return found.sort((a, b) => a.start - b.start)
})

const foldedBases = PLANT_BASES.map(({ bases, foods }) => ({ bases: bases.map(fold), foods: foods.map(fold) }))

/** True for the milk of Hafermilch, and false for Mandel-Milchschokolade. `previous` is the token before. */
function isPlantBased(token, previous, { word, start, end }) {
  if (!ENDINGS.has(token.slice(end))) return false
  const before = start > 0 ? token.slice(0, start) : previous
  return foldedBases.some(({ bases, foods }) => foods.includes(word) && bases.some((base) => before.endsWith(base)))
}

const FREE_OF = /^(\p{L}{2,}?)frei(e|er|es|en|em)?$/u
const WITHOUT = /^(ohne|kein|keine)$/
const VEGAN = /^((vegan|pflanzlich)(e|er|es|en|em)?|veggie.*|.*ersatz|.*alternativen?)$/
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

const ANIMALS = ['beef', 'pork', 'lamb', 'game', 'poultry', 'fish', 'seafood']
const namesAnimal = ({ kinds, weak, assumed }) =>
  !weak && assumed.length === 0 && ANIMALS.some((animal) => kinds.includes(animal))

/** True for the first word of `gehacktes Basilikum` and of `Burger Buns`, which are no meat. */
const isNoMeat = (token, next) =>
  (token === 'gehacktes' && foodsInToken(next).length > 0) || (token === 'burger' && /^buns?$/.test(next))

function foodsInTokens(tokens) {
  return tokens.flatMap((token, at) =>
    isNoMeat(token, tokens[at + 1] ?? '')
      ? []
      : foodsInToken(token).filter((food) => !isPlantBased(token, tokens[at - 1] ?? '', food)),
  )
}

/** Beside an animal, a cut is no food of its own, and a sausage is not assumed to be pork: `Filet vom Lachs`. */
function kindsOf(foods) {
  if (!foods.some(namesAnimal)) return foods.flatMap(({ kinds }) => kinds)
  return foods.filter(({ weak }) => !weak).flatMap(({ kinds, assumed }) => kinds.filter((id) => !assumed.includes(id)))
}

/** `Butter oder vegane Margarine` names two foods, and `vegane` belongs to the second one. */
const partsOf = (text) => text.split(/[\s(,](?:und|oder|bzw\.?|alternativ|auch)\s|[/&+]/i)

function analysePart(text) {
  const { absent, present } = splitAbsent(tokensOf(text).filter((token) => !FRIED.test(token)))
  const without = [
    ...(present.some((token) => VEGAN.test(token)) ? ANIMAL_KINDS : []),
    ...(present.some((token) => VEGETARIAN.test(token)) ? MEAT_AND_FISH : []),
  ]
  const foods = foodsInTokens(present).filter((food) => !without.some((kind) => food.kinds.includes(kind)))
  const absentKinds = absent.map(kindOfName)
  return { tokens: present, kinds: kindsOf(foods).filter((kind) => !absentKinds.includes(kind)) }
}

const meaningOf = remembered((name) => {
  const parts = partsOf(name).map(analysePart)
  const kinds = new Set(parts.flatMap((part) => part.kinds))
  return {
    tokens: parts.flatMap((part) => part.tokens),
    kinds,
    groups: new Set([...kinds].map((id) => byId.get(id).category).filter(Boolean)),
  }
})

const SYNONYMS_OF = new Map(
  SYNONYMS.flatMap((same) => {
    const stems = same.map((word) => stem(fold(word)))
    return stems.map((word) => [word, stems])
  }),
)

const falseEnds = new Set(FALSE_ENDS.map(fold))
const falseStarts = new Set(FALSE_STARTS.map(fold))

/** Where an excluded word stands in a token, or -1. A word of 3 letters can also start or end it: Grüntee. */
function excludedPosition(token, word) {
  if (word.length !== MIN_PART) return positionIn(token, word)
  const rest = token.length - word.length
  if (token.startsWith(word) && (ENDINGS.has(token.slice(MIN_PART)) || rest >= MIN_PART)) return 0
  return token.endsWith(word) && rest >= MIN_PART ? rest : -1
}

/** True when the token holds the excluded word, and not only as the end of another food such as Süßkartoffel. */
function holdsWord(token, word) {
  const at = excludedPosition(token, word)
  if (at < 0) return false
  return !foodsInToken(token).some(
    (food) =>
      (falseEnds.has(food.word) && food.start < at && food.end > at) ||
      (falseStarts.has(food.word) && food.start === at) ||
      (food.start === at && isPlantBased(token, '', food)),
  )
}

/** The word as it is written, its stem when that is long enough to find, and the synonyms. */
function searchWords(token) {
  const root = stem(token)
  return [...new Set([token, root, ...(SYNONYMS_OF.get(root) ?? [])])].filter(
    (word) => word === token || word.length > MIN_PART,
  )
}

const NOT_SAID = /^(alle|jede|roh|frisch)(r|s|n|e|er|es|en)?$/
const ofTerm = (text) =>
  tokensOf(text)
    .filter((token) => !NOT_SAID.test(token))
    .join(' ')

const termsOf = remembered((term) =>
  partsOf(term)
    .map(ofTerm)
    .filter(Boolean)
    .map((text) => ({
      kind: kindOfName(text) ?? kindOfName(text.replace(/produkte?$/, '')),
      words: text.split(' ').map((token) => ({ root: stem(token), search: searchWords(token) })),
    })),
)

function isExcludedBy(name, term, ownKinds) {
  const { tokens, kinds } = meaningOf(name)
  const holdsOneOf = ({ root, search }) =>
    tokens.some((token) => stem(token) === root || search.some((word) => holdsWord(token, word)))
  return termsOf(term).some(({ kind, words }) =>
    kind ? kinds.has(kind) || ownKinds.has(kind) : words.every(holdsOneOf),
  )
}

// The kind that a whole food group means. `grains` and `other` have none: a grain need not hold gluten.
const KIND_OF_GROUP = new Map(
  ALL_CATEGORIES.map((group) => [group, group === 'processedMeat' ? 'sausage' : group]).filter(([, id]) =>
    byId.has(id),
  ),
)
const kindsOfGroups = (groups) =>
  new Set(
    groups
      .filter((group) => KIND_OF_GROUP.has(group))
      .flatMap((group) => [...withWiderKinds(KIND_OF_GROUP.get(group))]),
  )

const NO_OWN_WORDS = new Map()

/** The own words for a lookup by food. The caller makes it for each request, and nothing here remembers it. */
export function ownWordsOf(words) {
  return new Map(words.map(({ name, categories }) => [foodKey(name), categories]))
}

const ownGroupsOf = (name, ownWords) => ownWords.get(foodKey(name)) ?? []

/** The names without a second one of the same food. */
export function onePerFood(names) {
  const firstOf = new Map()
  for (const name of names) if (!firstOf.has(foodKey(name))) firstOf.set(foodKey(name), name)
  return [...firstOf.values()]
}

/** The food groups in a name, as the categories of the contract. Empty for a name that is not known. */
export function foodGroupsOf(name, ownWords = NO_OWN_WORDS) {
  return [...new Set([...meaningOf(name).groups, ...ownGroupsOf(name, ownWords)])]
}

/** False for a name without a known word. `vegane Butter` is known, although it is in no food group. */
export function isKnown(name, ownWords = NO_OWN_WORDS) {
  return ownWords.has(foodKey(name)) || meaningOf(name).tokens.some((token) => foodsInToken(token).length > 0)
}

/** The food groups that a profile allows. A profile without a list allows each one. */
export function allowedGroups({ allowedCategories }) {
  return allowedCategories.length === 0 ? ALL_CATEGORIES : allowedCategories
}

/** True when the name holds an excluded ingredient, or a food of a group that is not in `allowedCategories`. */
export function excludes({ excludedIngredients, allowedCategories }, name, ownWords = NO_OWN_WORDS) {
  const ownKinds = kindsOfGroups(ownGroupsOf(name, ownWords))
  return (
    excludedIngredients.some((term) => isExcludedBy(name, term, ownKinds)) ||
    foodGroupsOf(name, ownWords).some((group) => !allowedCategories.includes(group))
  )
}

// Words that say nothing about which food it is.
const DESCRIPTION = /^(frisch|bio|reif)(e|er|es|en|em)?$/
// A size says nothing for what one buys by the piece. `Große Bohnen` are another food than `kleine Bohnen`.
const SIZE = /^(klein|gross|mittelgross)(e|er|es|en|em)?$/
const BY_THE_PIECE = ['vegetables', 'fruits', 'eggs']
// The work in the kitchen says nothing behind a comma, for a food that one cuts at home. `Gehackte Tomaten` and
// `Rindfleisch, gehackt` are foods that one buys.
const PREPARATION =
  /^(fein|grob|gehackt|gewurfelt|gerieben|geschnitten|gehobelt|gepresst|geschalt|entkernt|halbiert)(e|er|es|en|em)?$/
const CUT_AT_HOME = ['vegetables', 'herbsSpices', 'cheese']

const withoutNoise = (text, noise) =>
  tokensOf(text)
    .filter((token) => !noise.some((pattern) => pattern.test(token)))
    .map((token) => token.replace(/^bio(?=\p{L}{2})/u, ''))

const foodKey = remembered((name) => {
  const { groups, kinds } = meaningOf(name)
  const noise = [DESCRIPTION, ...(BY_THE_PIECE.some((group) => groups.has(group)) ? [SIZE] : [])]
  const afterComma = CUT_AT_HOME.some((kind) => kinds.has(kind)) ? [...noise, PREPARATION] : noise
  const [head, ...tail] = name.split(/[,(]/)
  const tokens = [...withoutNoise(head, noise), ...withoutNoise(tail.join(' '), afterComma)]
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
