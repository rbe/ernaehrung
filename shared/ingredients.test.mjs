// id: ADR-2026-12-25-qth
import { describe, expect, it } from 'vitest'
import { KINDS, PLANT_BASES, SYNONYMS } from './foods.mjs'
import { ALL_CATEGORIES, allowedGroups, excludes, foodGroupsOf, sameIngredient } from './ingredients.mjs'
import spec from './openapi.json' with { type: 'json' }

const excludesTerm = (term, name) => excludes({ excludedIngredients: [term], allowedCategories: ALL_CATEGORIES }, name)

describe('food groups of a name', () => {
  it.each([
    ['Lachsfilet', ['fish']],
    ['Lachs Filet', ['fish']],
    ['Thunfischsteak', ['fish']],
    ['Garnelen', ['seafood']],
    ['Tintenfisch', ['seafood']],
    ['Hähnchenbrust', ['poultry']],
    ['Putenschnitzel', ['poultry']],
    ['Rinderhack', ['redMeat']],
    ['Filet', ['redMeat']],
    ['Leberkäse', ['processedMeat']],
    ['Parmesan', ['dairy']],
    ['Crème fraîche', ['dairy']],
    ['Milchschokolade', ['dairy', 'sweets']],
    ['Kokosmilch', ['fruits']],
    ['Tamarinde', ['fruits']],
    ['Fruchtfleisch', ['fruits']],
    ['Flammkuchen', ['grains']],
    ['Buchweizenmehl', ['grains']],
    ['Mehligkochende Kartoffeln', ['vegetables']],
    ['Butternusskürbis', ['vegetables']],
    ['Kichererbsen', ['legumes']],
    ['Eiswürfel', []],
    ['Xylit', []],
    ['', []],
  ])('%s: %j', (name, groups) => {
    expect(foodGroupsOf(name)).toEqual(groups)
  })

  it('knows each category of the contract and no other', () => {
    expect(ALL_CATEGORIES).toEqual(spec.components.schemas.FoodCategory.enum)
    for (const kind of KINDS) expect(ALL_CATEGORIES, kind.id).toContain(kind.category)
  })
})

describe('an excluded ingredient', () => {
  it.each([
    ['Fisch', 'Lachsfilet'],
    ['Fisch und Meeresfrüchte', 'Garnelen'],
    ['Fleisch', 'Hühnerbrühe'],
    ['Fleisch', 'Gelatine'],
    ['Rotes Fleisch', 'Lammkeule'],
    ['Rotes Fleisch', 'Hackfleisch'],
    ['Milchprodukte', 'Gouda'],
    ['Laktose', 'Sahne'],
    ['Eier', 'Mayonnaise'],
    ['ei', 'Eier'],
    ['Gluten', 'Dinkelbrot'],
    ['Gluten', 'Sojasauce'],
    ['Nüsse', 'Mandelmilch'],
    ['Nüsse', 'Erdnussöl'],
    ['Sesam', 'Sesamöl'],
    ['Pilze', 'Champignons'],
    ['Alkohol', 'Rotwein'],
    ['Möhren', 'Karottensaft'],
    ['Kokos', 'Kokosmilch'],
    ['rote Zwiebeln', 'Zwiebel, rot'],
    ['Lakritz', 'Lakritze'],
    ['Milch', 'Laktosefreie Milch'],
  ])('%s excludes %s', (term, name) => {
    expect(excludesTerm(term, name)).toBe(true)
  })

  it.each([
    ['Lamm', 'Flammkuchen'],
    ['Rind', 'Tamarinde'],
    ['Milch', 'Kokosmilch'],
    ['Milchprodukte', 'Hafer-Drink'],
    ['Milchprodukte', 'Erdnussbutter'],
    ['Käse', 'Leberkäse'],
    ['ei', 'Reis'],
    ['ei', 'Petersilie'],
    ['Alkohol', 'Schweinefilet'],
    ['Alkohol', 'alkoholfreies Bier'],
    ['Alkohol', 'Rumpsteak'],
    ['Laktose', 'laktosefreie Milch'],
    ['Zucker', 'Müsli ohne Zucker'],
    ['Zucker', 'Zuckerschoten'],
    ['Gluten', 'Reisnudeln'],
    ['Nüsse', 'Muskatnuss'],
    ['Fleisch', 'vegane Salami'],
    ['Fleisch', 'Sojahack'],
    ['Kartoffeln', 'Süßkartoffel'],
    ['kalte Speisen', 'Reis'],
    ['-', 'Reis'],
  ])('%s does not exclude %s', (term, name) => {
    expect(excludesTerm(term, name)).toBe(false)
  })

  it('finds each name of a kind in itself', () => {
    const lost = KINDS.flatMap(({ names }) => names).filter((name) => !excludesTerm(name, name))
    expect(lost).toEqual([])
  })
})

describe('the allowed food groups', () => {
  const withoutFish = ALL_CATEGORIES.filter((group) => group !== 'fish')

  it('excludes a food of another group, and no unknown food', () => {
    const limits = { excludedIngredients: [], allowedCategories: withoutFish }
    expect(excludes(limits, 'Forelle')).toBe(true)
    expect(excludes(limits, 'Reis')).toBe(false)
    expect(excludes(limits, 'Xylit')).toBe(false)
  })

  it('allows each group without a list', () => {
    expect(allowedGroups({ allowedCategories: [] })).toEqual(ALL_CATEGORIES)
    expect(allowedGroups({ allowedCategories: withoutFish })).toEqual(withoutFish)
  })
})

describe('the same food', () => {
  it.each([
    ['Ei', 'Eier'],
    ['Bio-Eier', 'ei '],
    ['Äpfel', 'Apfel'],
    ['Zwiebeln', 'Zwiebel'],
    ['Avocados', 'Avocado'],
    ['Möhren', 'Karotte'],
    ['frische Petersilie', 'Petersilie, gehackt'],
    ['Bio', 'bio'],
  ])('%s is %s', (a, b) => {
    expect(sameIngredient(a, b)).toBe(true)
  })

  it.each([
    ['Milch (laktosefrei)', 'Milch'],
    ['gehackte Tomaten', 'Tomaten'],
    ['Süßkartoffel', 'Kartoffel'],
    ['rote Zwiebel', 'Zwiebel'],
    ['Butter', 'Butt'],
    ['Reis', 'Eis'],
    ['Kokosmilch', 'Milch'],
  ])('%s is not %s', (a, b) => {
    expect(sameIngredient(a, b)).toBe(false)
  })

  it('keeps each known word apart from the others that are no synonym', () => {
    const known = [...new Set(KINDS.flatMap((kind) => kind.words))]
    const synonyms = (a, b) => SYNONYMS.some((same) => same.includes(a) && same.includes(b))
    const mixed = known.flatMap((a, at) =>
      known.slice(at + 1).flatMap((b) => (sameIngredient(a, b) && !synonyms(a, b) ? [`${a} ${b}`] : [])),
    )
    expect(mixed).toEqual(['ei eier'])
  })
})

it('holds each word of the list once in its kind, in lower case', () => {
  const lists = [...KINDS.map((kind) => kind.words), ...PLANT_BASES.flatMap(({ bases, foods }) => [bases, foods])]
  for (const list of [...lists, ...SYNONYMS]) {
    expect(list).toEqual([...new Set(list)])
    expect(list.filter((word) => word !== word.toLowerCase())).toEqual([])
  }
})
