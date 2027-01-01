// id: ADR-2026-12-25-qth
import { describe, expect, it } from 'vitest'
import { KINDS, PLANT_BASES, SYNONYMS } from './foods.mjs'
import {
  ALL_CATEGORIES,
  allowedGroups,
  excludes,
  foodGroupsOf,
  isKnown,
  ownWordsOf,
  sameIngredient,
} from './ingredients.mjs'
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
    ['Leberkäse', ['processedMeat', 'redMeat']],
    ['Putensalami', ['poultry', 'processedMeat']],
    ['Mayonnaise', ['condiments', 'eggs']],
    ['Pesto', ['condiments', 'dairy']],
    ['Sojasauce', ['condiments', 'legumes']],
    ['H-Milch', ['dairy']],
    ['Bier', ['beverages']],
    ['gehacktes Basilikum', ['herbsSpices']],
    ['Gehacktes', ['redMeat']],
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
    ['eifreie Mayonnaise', ['condiments']],
    ['Sesamöl', ['oils', 'other']],
    // Found with the names of a public food list.
    ['würziger Tofu', ['legumes']],
    ['gebackene Bohnen', ['legumes']],
    ['angebratene Zwiebeln', ['vegetables']],
    ['Honigmelone', ['fruits']],
    ['Zimtschnecke', ['grains']],
    ['Weinbergschnecke', ['seafood']],
    ['Erdbeerjoghurt', ['dairy', 'fruits']],
    ['Joghurtalternative aus Soja', ['legumes']],
    ['Pouletschnitzel', ['poultry']],
    ['Kirschtomaten', ['vegetables']],
    ['Eistee', ['beverages']],
    ['Himbeereis', ['dairy', 'fruits']],
    ['Nusseis', ['dairy', 'other']],
    ['Basmatireis', ['grains']],
    ['Sojaeis', ['legumes']],
    ['Kirsch', ['beverages']],
    ['Schnecken', ['seafood']],
    ['Käseschnecken', ['dairy']],
    ['Gemüseplätzli', ['vegetables']],
    ['Holunderbeereis', ['dairy']],
    ['Füllung (Sellerie, Speck)', ['processedMeat', 'redMeat', 'vegetables']],
    ['Linsenbolognaise', ['legumes']],
    ['Himbeeressig', ['condiments']],
    ['Branntweinessig', ['condiments']],
    ['Milchalternativen', []],
    ['', []],
  ])('%s: %j', (name, groups) => {
    expect(foodGroupsOf(name).sort()).toEqual(groups)
  })

  it('knows each category of the contract and no other', () => {
    expect(ALL_CATEGORIES).toEqual(spec.components.schemas.FoodCategory.enum)
    for (const kind of KINDS) if (kind.category) expect(ALL_CATEGORIES, kind.id).toContain(kind.category)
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

describe('an excluded ingredient in many names', () => {
  const table = {
    Reis: 'Basmatireis, Risottoreis, Reisnudeln, Reiswaffeln',
    Mais: 'Maismehl, Maisstärke, Zuckermais',
    Pute: 'Putenbrust, Putenschnitzel, Puten',
    Ente: 'Entenbrust',
    Hefe: 'Hefeteig, Trockenhefe',
    Reh: 'Rehrücken',
    Tee: 'Grüntee, Teebeutel',
    Anis: 'Sternanis',
    Rübe: 'Steckrübe',
    Ei: 'Bio-Ei, Landei, Freilandei, Osterei, Eischnee',
    Lachs: 'Wildlachs, Räucherlachs',
    Aal: 'Räucheraal',
    Tomaten: 'Fleischtomaten, Tomatenmark',
    Essig: 'Weinessig',
    Salami: 'Salami, Putensalami',
    Salat: 'Feldsalat, Eisbergsalat',
    Trauben: 'Weintrauben',
    Nudeln: 'Glasnudeln',
    Milchprodukte:
      'H-Milch, Butter oder vegane Margarine, Haselnuss-Milchschokolade, Mandel-Butterkekse, Kokosquark, Eis, Sahne (oder vegane Alternative), Butter bzw. vegane Margarine',
    Fleisch:
      'Pfeffersteak, Sahneschnitzel, Paprikagulasch, Zwiebelbraten, Kohlrouladen, Zwiebelfleisch, Hackfleisch oder veganes Hack, Burger',
    Weizen: 'Mehl, Nudeln, Couscous, Brot, Pizzateig',
    Schwein:
      'Bratwurst, Mortadella, Leberkäse, Wiener Würstchen, Gemischtes Hackfleisch, Hackfleisch (Rind und Schwein), Gelatine',
    Geflügel: 'Putensalami, Geflügelwurst',
    Rind: 'Rindersalami',
    'Fisch ': 'Filet vom Lachs',
    Gluten: 'Bier, Weißbier, Pils, Dinkelmehl, Kartoffelpizza',
    Alkohol: 'Pils, Cidre, Mirin',
    Eier: 'Biskuit, Crêpes',
    'Nüsse (alle)': 'Walnüsse, Studentenfutter',
    'alle Nüsse': 'Walnüsse',
    'rohe Eier': 'Eier',
    Kuhmilchprodukte: 'Milch',
    Weizenprodukte: 'Weizenmehl',
    Fischprodukte: 'Lachs, Worcester Sauce',
    Garnelen: 'Shrimps',
    constructor: 'constructor',
  }
  const pairsOf = (names) =>
    Object.entries(names).flatMap(([term, list]) => list.split(', ').map((name) => [term, name]))

  it.each(pairsOf(table))('%s excludes %s', (term, name) => {
    expect(excludesTerm(term, name)).toBe(true)
  })

  const others = {
    Lachs: 'Seelachs',
    Salami: 'Bratwurst',
    Eier: 'Eiswürfel, Eis, Ei-Ersatz',
    Fleisch:
      'Fleischersatz, Gemüseschnitzel, Petersilienstrauß, Studentenfutter, Fruchtfleisch, Burgerbrötchen, Burger Buns, Veggie-Burger, Bohnenburger, Tofuwürstchen, Steakpfeffer, Hagebuttentee',
    Weizen: 'Buchweizen, Dinkelmehl, Roggenmehl',
    'Rotes Fleisch': 'Filet vom Lachs, Puten Wurst',
    Schwein:
      'Hackfleisch vom Rind, Hackfleisch (Rind), Lammbratwurst, Wurst vom Geflügel, Rinderhack, Putenwurst, Rindersalami, Hähnchenschinken',
    Milchprodukte: 'Mayonnaise (vegan), Cashewkäse, Sojajoghurt, Mandelmilch, Butternuss, Apfelbutter',
    Wein: 'Schwein',
    Kartoffeln: 'Süßkartoffeln',
    Sahne: 'Sojasahne',
  }
  it.each(pairsOf(others))('%s does not exclude %s', (term, name) => {
    expect(excludesTerm(term, name)).toBe(false)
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
    ['Parmesan, gerieben', 'Parmesan'],
    ['große Zwiebeln', 'Zwiebel'],
    ['Shrimps', 'Garnelen'],
    ['Champignons', 'Champignon'],
    ['Steaks', 'Steak'],
    ['Kürbisse', 'Kürbis'],
    ['Pizzen', 'Pizza'],
    ['Kürbiskerne', 'Kürbiskern'],
    ['Spiegeleier', 'Spiegelei'],
    ['Zucchetti', 'Zucchini'],
    ['Butterkeks', 'Butterkekse'],
    ['Zitronenmelisse', 'Zitronenmelissen'],
  ])('%s is %s', (a, b) => {
    expect(sameIngredient(a, b)).toBe(true)
  })

  it.each([
    ['Milch (laktosefrei)', 'Milch'],
    ['gehackte Tomaten', 'Tomaten'],
    ['Süßkartoffel', 'Kartoffel'],
    ['rote Zwiebel', 'Zwiebel'],
    ['Butter', 'Butt'],
    ['Rindfleisch, gehackt', 'Rindfleisch'],
    ['Mandeln, gerieben', 'Mandeln'],
    ['große Bohnen', 'kleine Bohnen'],
    ['Kirsch', 'Kirschen'],
    ['Kohle', 'Kohl'],
    ['gebratenes Hähnchen', 'Hähnchen'],
    ['Rinde', 'Rind'],
    ['Reis', 'Eis'],
    ['Kokosmilch', 'Milch'],
  ])('%s is not %s', (a, b) => {
    expect(sameIngredient(a, b)).toBe(false)
  })

  it('keeps each known word apart from the others that are no synonym', () => {
    // `erdbeer` stands beside `erdbeere`, because it is the form inside Erdbeerjoghurt.
    const known = [...new Set(KINDS.flatMap((kind) => kind.words))].filter((word) => !word.endsWith('beer'))
    const synonyms = (a, b) => SYNONYMS.some((same) => same.includes(a) && same.includes(b))
    const mixed = known.flatMap((a, at) =>
      known.slice(at + 1).flatMap((b) => (sameIngredient(a, b) && !synonyms(a, b) ? [`${a} ${b}`] : [])),
    )
    expect(mixed).toEqual(['ei eier', 'ei bioei', 'eier bioei'])
  })
})

it('holds each word of the list once in its kind, in lower case', () => {
  const lists = [...KINDS.map((kind) => kind.words), ...PLANT_BASES.flatMap(({ bases, foods }) => [bases, foods])]
  for (const list of [...lists, ...SYNONYMS]) {
    expect(list).toEqual([...new Set(list)])
    expect(list.filter((word) => word !== word.toLowerCase())).toEqual([])
  }
})

describe('an own word', () => {
  const all = { allowedCategories: ALL_CATEGORIES }
  const own = (...categories) => ownWordsOf([{ name: 'Zorbel', categories }])

  it('gives a name its food groups, also in the plural, and adds to the word list', () => {
    expect(foodGroupsOf('Zorbel', own('grains', 'other'))).toEqual(['grains', 'other'])
    expect(foodGroupsOf('Zorbeln', own('grains'))).toEqual(['grains'])
    const milk = ownWordsOf([{ name: 'Milch', categories: ['sweets'] }])
    expect(foodGroupsOf('Milch', milk)).toEqual(['dairy', 'sweets'])
  })

  it('is forgotten when the caller has it no more', () => {
    expect(foodGroupsOf('Zorbel', own('grains'))).toEqual(['grains'])
    expect(foodGroupsOf('Zorbel')).toEqual([])
  })

  it.each([
    ['Fleisch', 'redMeat'],
    ['Fleisch', 'poultry'],
    ['Wurst', 'processedMeat'],
    ['Milchprodukte', 'dairy'],
    ['Laktose', 'dairy'],
    ['Gemüse', 'vegetables'],
  ])('excluded %s finds the group %s', (term, group) => {
    expect(excludes({ ...all, excludedIngredients: [term] }, 'Zorbel', own(group))).toBe(true)
  })

  it.each([
    ['Milch', 'dairy'],
    ['Gluten', 'grains'],
    ['Nüsse', 'other'],
    ['Rindfleisch', 'redMeat'],
  ])('excluded %s does not find the group %s', (term, group) => {
    expect(excludes({ ...all, excludedIngredients: [term] }, 'Zorbel', own(group))).toBe(false)
  })

  it('counts for a group that the profile does not allow', () => {
    const noFish = { excludedIngredients: [], allowedCategories: ALL_CATEGORIES.filter((group) => group !== 'fish') }
    expect(excludes(noFish, 'Zorbel', own('fish'))).toBe(true)
    expect(excludes(noFish, 'Zorbel')).toBe(false)
  })

  it('tells a known name from an unknown one', () => {
    expect(['Lachs', 'vegane Butter', 'Weizen', 'Zorbel'].map((name) => isKnown(name))).toEqual([
      true,
      true,
      true,
      false,
    ])
    expect(isKnown('Zorbel ohne Milch')).toBe(false)
    expect(isKnown('Zorbel', own('fish'))).toBe(true)
  })
})

it('finds cherries and snails in a longer word, and not in a tomato or a pastry', () => {
  const finds = (term, name) => excludes({ excludedIngredients: [term], allowedCategories: ALL_CATEGORIES }, name)
  expect(['Kirschkuchen', 'Kirschsaft', 'Sauerkirschen'].filter((name) => !finds('Kirschen', name))).toEqual([])
  expect(finds('Kirschen', 'Kirschtomaten')).toBe(false)
  expect(['Wellhornschnecken', 'Schneckenragout'].filter((name) => !finds('Meeresfrüchte', name))).toEqual([])
  expect(finds('Schnecken', 'Weinbergschnecken')).toBe(true)
  expect(finds('Schnecken', 'Zimtschnecken')).toBe(false)
})
