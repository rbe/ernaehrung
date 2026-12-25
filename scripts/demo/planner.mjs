// The invented food planner of Alex, who lives with Mia: two flats, a trip, recipes, and three weeks of
// dinners around today. Nothing here is a record of a real person.

import { createPlannerFiles } from '../../server/planer/files.mjs'
import { seedStarterProfiles } from '../../server/planer/starter-profiles.mjs'
import { dayKey } from './diary.mjs'

const ALEX = 'demo-person-alex'
const MIA = 'demo-person-mia'
const HOME = 'demo-flat-home'
const HOLIDAY_FLAT = 'demo-flat-holiday'
const FIRST_DAY = -7
const LAST_DAY = 13
const TRIP_FIRST_DAY = 16
const TRIP_LAST_DAY = 20

const PERSONS = [
  { id: ALEX, name: 'Alex', color: '#60a5fa' },
  { id: MIA, name: 'Mia', color: '#c084fc' },
]

function flats(today) {
  return [
    {
      id: HOME,
      name: 'Wohnung Lindenhof',
      type: 'home',
      isPrimary: true,
      defaultOccupants: [ALEX, MIA],
      fridgeContents: [
        { ingredient: 'Kartoffeln', quantity: '1', unit: 'kg', addedAt: today, expiresAt: dayKey(today, 10) },
      ],
    },
    {
      id: HOLIDAY_FLAT,
      name: 'Ferienwohnung Ostsee',
      type: 'travel',
      isPrimary: false,
      defaultOccupants: [],
      fridgeContents: [],
    },
  ]
}

function trip(today) {
  return {
    id: 'demo-trip-ostsee',
    flatId: HOLIDAY_FLAT,
    name: 'Ostsee',
    startDate: dayKey(today, TRIP_FIRST_DAY),
    endDate: dayKey(today, TRIP_LAST_DAY),
    persons: [ALEX, MIA],
    kitchenCapability: 'basic',
  }
}

const RECIPES = [
  {
    title: 'Kartoffelsuppe',
    tags: ['Suppe'],
    cookTimeMins: 20,
    ingredients: [
      { name: 'Kartoffeln', quantity: '600', unit: 'g', isOptional: false },
      { name: 'Lauch', quantity: '1', unit: 'Stange', isOptional: false },
      { name: 'Petersilie', quantity: '1', unit: 'Bund', isOptional: true },
    ],
    steps: ['Gemüse schneiden.', '20 Minuten kochen.', 'Pürieren.'],
  },
  {
    title: 'Linsensalat',
    tags: ['ohne Herd'],
    cookTimeMins: 0,
    ingredients: [
      { name: 'Linsen', quantity: '1', unit: 'Dose', isOptional: false },
      { name: 'Paprika', quantity: '2', unit: 'Stück', isOptional: false },
    ],
    steps: ['Linsen abspülen.', 'Paprika würfeln.', 'Alles mischen.'],
  },
]

const recipeId = (n) => `demo-recipe-${n}`

function recipes(today) {
  return RECIPES.map((recipe, n) => ({
    ...recipe,
    id: recipeId(n),
    sourceType: 'userCreated',
    prepTimeMins: 15,
    servings: 2,
    likes: [MIA],
    skips: [],
    savedAt: `${dayKey(today, -20)}T18:00:00.000Z`,
    usageHistory: [],
  }))
}

/** Mia is away on each fifth day, so the two persons do not always eat together. */
const presentOn = (day) => (day % 5 === 0 ? [ALEX] : [ALEX, MIA])

const presence = ({ day, date }) => presentOn(day).map((personId) => ({ personId, date, flatId: HOME }))

function mealPlan({ day, date }) {
  const n = Math.abs(day) % RECIPES.length
  const meal = {
    id: `demo-meal-${date}`,
    type: 'dinner',
    name: RECIPES[n].title,
    recipeId: recipeId(n),
    scaledServings: presentOn(day).length,
    ingredients: RECIPES[n].ingredients.map(({ name, quantity, unit }) => ({ name, quantity, unit })),
    plannedBy: ALEX,
  }
  return { date, flatId: HOME, meals: [meal] }
}

function writeByMonth(files, kind, rows) {
  for (const month of new Set(rows.map((row) => row.date.slice(0, 7)))) {
    files.writeMonth(
      kind,
      month,
      rows.filter((row) => row.date.startsWith(month)),
    )
  }
}

/** Writes the planner up to two weeks after `today` into the folder `dir`. */
export function writeDemoPlanner(dir, today) {
  const files = createPlannerFiles(dir)
  seedStarterProfiles(files)
  files.writeList('persons', PERSONS)
  files.writeList('flats', flats(today))
  files.writeList('trips', [trip(today)])
  files.writeList('recipes', recipes(today))
  files.writeOnboarding({ currentStep: 'done', status: 'completed' })
  const days = Array.from({ length: LAST_DAY - FIRST_DAY + 1 }, (_, n) => ({
    day: FIRST_DAY + n,
    date: dayKey(today, FIRST_DAY + n),
  }))
  writeByMonth(files, 'presence', days.flatMap(presence))
  writeByMonth(files, 'mealplan', days.map(mealPlan))
}
