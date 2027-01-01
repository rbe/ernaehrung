// id: ADR-2026-12-25-qth
import { readdirSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { isoWeekOf } from './dates.mjs'
import { createPlannerFiles } from './files.mjs'
import { seedStarterProfiles } from './starter-profiles.mjs'
import { startPlanner } from './test-harness.mjs'
import { shoppingList } from './shopping.mjs'

let app
let kim
let alex
let home
let away
const api = (method, pathname, body) => app.call(method, `/api/planer/${pathname}`, body)
const at = (date, person, flatId, extra) => api('PUT', `presence/${date}/${person.id}`, { flatId, ...extra })
const meal = (...names) => ({
  id: names.join('-'),
  type: 'dinner',
  ingredients: names.map((name) => ({ name, quantity: '1', unit: 'x' })),
})
const day = async (date, flat) => (await api('GET', `day?date=${date}&flatId=${flat.id}`)).body

beforeEach(async () => {
  app = await startPlanner()
  kim = await app.create('persons', { name: 'Kim' })
  alex = await app.create('persons', { name: 'Alex' })
  home = await app.create('flats', { name: 'Nord', type: 'home', isPrimary: true })
  away = await app.create('flats', { name: 'Reise', type: 'travel', fridgeContents: [{ ingredient: ' Reis ' }] })
})
afterEach(() => app.stop())

describe('rule 6: computed, not stored', () => {
  it('gives the week over a month boundary and stores nothing for it', async () => {
    await at('2026-11-30', kim, home.id)
    await at('2026-12-06', alex, home.id)
    await at('2026-12-07', alex, home.id)
    const trip = await app.create('trips', { flatId: away.id, startDate: '2026-12-06', endDate: '2026-12-09' })
    await app.create('trips', { flatId: away.id, startDate: '2026-12-07', endDate: '2026-12-09' })
    const before = readdirSync(app.dir)
    const week = (await api('GET', 'week?date=2026-12-03')).body
    expect(week).toMatchObject({ weekStart: '2026-11-30', weekEnd: '2026-12-06', trips: [trip] })
    expect(week.cells.map((c) => c.date)).toEqual(['2026-11-30', '2026-12-06'])
    await api('GET', 'shopping?date=2026-12-03')
    await day('2026-12-03', home)
    expect(readdirSync(app.dir)).toEqual(before)
  })

  it('merges the profiles of the present persons', async () => {
    const vegetables = ['vegetables', 'fruits']
    await app.create('profiles', {
      name: 'A',
      assignedTo: [kim.id],
      excludedIngredients: ['Ei'],
      allowedCategories: vegetables,
      maxPrepTimeMins: 45,
    })
    await app.create('profiles', {
      name: 'B',
      assignedTo: [alex.id],
      excludedIngredients: ['Ei', 'Honig'],
      maxPrepTimeMins: 20,
    })
    await at('2026-12-25', kim, home.id)
    await at('2026-12-25', alex, home.id)
    expect((await day('2026-12-25', home)).mergedProfile).toMatchObject({
      personIds: [kim.id, alex.id],
      excludedIngredients: ['Ei', 'Honig'],
      allowedCategories: vegetables,
      maxPrepTimeMins: 20,
      kitchenCapability: 'full',
    })
  })

  it('caps a basic travel kitchen at 30 minutes and takes the kitchen of the trip', async () => {
    await at('2026-12-25', kim, away.id)
    expect((await day('2026-12-25', away)).mergedProfile).toMatchObject({
      kitchenCapability: 'basic',
      maxPrepTimeMins: 30,
    })
    await app.create('trips', {
      flatId: away.id,
      startDate: '2026-12-24',
      endDate: '2026-12-26',
      kitchenCapability: 'none',
    })
    const detail = await day('2026-12-25', away)
    expect(detail.mergedProfile).toMatchObject({ kitchenCapability: 'none', maxPrepTimeMins: null })
    expect(detail.fridgeIngredients).toEqual(['reis'])
  })

  it('computes the compatibility of a recipe from the profiles as they are now', async () => {
    const soup = await app.create('recipes', {
      title: 'Suppe',
      ingredients: [{ name: 'Eier', quantity: '2', unit: '' }],
    })
    const profile = await app.create('profiles', { name: 'A', excludedIngredients: ['ei'] })
    expect((await api('GET', 'recipes')).body[0]).toMatchObject({
      compatibleProfileIds: [],
      incompatibleProfileIds: [profile.id],
    })
    await api('PUT', `profiles/${profile.id}`, { excludedIngredients: [] })
    expect((await api('GET', 'recipes')).body[0].compatibleProfileIds).toEqual([profile.id])
    expect(app.json('recipes.json')[0]).not.toHaveProperty('compatibleProfileIds')
    expect(app.json('recipes.json')[0].id).toBe(soup.id)
  })

  it('finds the food in the name, and counts the food groups of a profile', async () => {
    seedStarterProfiles(createPlannerFiles(app.dir))
    const ids = {}
    for (const { id, name } of (await api('GET', 'profiles')).body) ids[name] = id
    const conflictsOf = async (...names) => {
      const { ingredients } = meal(...names)
      const { id } = await app.create('recipes', { title: names.join(' '), ingredients })
      return (await api('GET', 'recipes')).body.find((recipe) => recipe.id === id).incompatibleProfileIds
    }
    expect(await conflictsOf('Lachsfilet')).toEqual([ids.Vegetarisch, ids.Vegan])
    expect(await conflictsOf('Garnelen')).toEqual([ids.Vegetarisch, ids.Vegan])
    expect(await conflictsOf('Reis', 'Parmesan')).toEqual([ids.Vegan, ids.TCM])
    expect(await conflictsOf('Flammkuchenteig', 'Tamarinde', 'Kokosmilch')).toEqual([])
  })

  it('takes the plural and a synonym at home for the same food', async () => {
    await api('PUT', `flats/${home.id}/fridge/Ei`, {})
    await api('PUT', `flats/${home.id}/fridge/Karotten`, {})
    await at('2026-12-25', kim, home.id)
    await api('PUT', `mealplans/2026-12-25/${home.id}`, { meals: [meal('Eier', 'Möhren', 'Eiernudeln')] })
    const { items } = (await api('GET', 'shopping?date=2026-12-25')).body
    expect(items.map((item) => item.ingredient)).toEqual(['Eiernudeln'])
  })

  it('lists what to buy and what to carry, and who does it', async () => {
    await at('2026-12-24', alex, home.id)
    await at('2026-12-25', kim, home.id, { travelOriginFlatId: away.id })
    await api('PUT', `mealplans/2026-12-25/${home.id}`, { meals: [meal('Lauch', 'Reis')] })
    const list = (await api('GET', 'shopping?date=2026-12-25')).body
    const base = { quantity: '1', unit: 'x', flatId: home.id, neededByDate: '2026-12-25' }
    expect(list.items).toEqual([
      { ...base, ingredient: 'Lauch', acquisitionType: 'buyFresh', assignedTo: alex.id },
      { ...base, ingredient: 'Reis', acquisitionType: 'carryFromTravel', sourceFlatId: away.id, assignedTo: kim.id },
    ])
  })

  // id: ADR-2026-12-25-qth
  it('names no carrier who travels from the source flat to another flat', () => {
    const flat = (id, fridgeContents = []) => ({ id, type: 'home', isPrimary: id === 's', fridgeContents })
    const row = (personId, date, flatId, travelOriginFlatId) => ({ personId, date, flatId, travelOriginFlatId })
    const list = shoppingList({
      week: isoWeekOf('2026-12-25'),
      flats: [flat('s', [{ ingredient: 'Reis' }]), flat('t'), flat('other')],
      presence: [row('here', '2026-12-22', 't', 's'), row('elsewhere', '2026-12-24', 'other', 's')],
      plans: [{ date: '2026-12-22', flatId: 't', meals: [meal('Reis')] }],
    })
    expect(list.items[0].assignedTo).toBe('here')
    const later = shoppingList({
      week: isoWeekOf('2026-12-25'),
      flats: [flat('s', [{ ingredient: 'Reis' }]), flat('t'), flat('other')],
      presence: [row('elsewhere', '2026-12-24', 'other', 's'), row('stays', '2026-12-25', 't')],
      plans: [{ date: '2026-12-25', flatId: 't', meals: [meal('Reis')] }],
    })
    expect(later.items[0]).not.toHaveProperty('assignedTo')
  })

  it('finds the buyer on the Sunday of the month before', async () => {
    await at('2027-02-28', alex, home.id)
    await at('2027-03-01', kim, home.id)
    await api('PUT', `mealplans/2027-03-01/${home.id}`, { meals: [meal('Lauch')] })
    const list = (await api('GET', 'shopping?date=2027-03-01')).body
    expect(list.items.map((item) => item.assignedTo)).toEqual([alex.id])
  })

  it('reads each month of a week over a month boundary once', async () => {
    await at('2026-11-30', kim, home.id)
    await api('PUT', `mealplans/2026-11-30/${home.id}`, { meals: [meal('Lauch')] })
    expect((await api('GET', 'shopping?date=2026-12-03')).body.items).toHaveLength(1)
  })

  it('takes the latest travel day as carrier, whatever the order of the rows', () => {
    const source = { id: 's', type: 'home', isPrimary: true, fridgeContents: [{ ingredient: 'Reis' }] }
    const target = { id: 't', type: 'home', isPrimary: false, fridgeContents: [] }
    const row = (personId, date, flatId, travelOriginFlatId) => ({ personId, date, flatId, travelOriginFlatId })
    const list = shoppingList({
      week: isoWeekOf('2026-12-25'),
      flats: [source, target],
      presence: [row('late', '2026-12-25', 't', 's'), row('early', '2026-12-22', 't', 's')],
      plans: [{ date: '2026-12-25', flatId: 't', meals: [meal('Reis')] }],
    })
    expect(list.items[0]).toMatchObject({ assignedTo: 'late', acquisitionType: 'carryFromFlatA' })
  })
})

describe('rule 7: presence decides', () => {
  it('leaves a plan without presence out of the list, keeps it, and counts it again', async () => {
    await api('PUT', `mealplans/2026-12-25/${home.id}`, { meals: [meal('Lauch')] })
    const items = async () => (await api('GET', 'shopping?date=2026-12-25')).body.items
    expect(await items()).toEqual([])
    const empty = await day('2026-12-25', home)
    expect(empty.presentPersonIds).toEqual([])
    expect(empty.mergedProfile.excludedIngredients).toEqual([])
    expect(empty.mergedProfile.allowedCategories).toHaveLength(17)
    expect(empty.meals).toHaveLength(1)
    await at('2026-12-25', kim, home.id)
    expect(await items()).toHaveLength(1)
    await api('DELETE', `presence/2026-12-25/${kim.id}`)
    expect(await items()).toEqual([])
    expect(app.json('mealplan_2026-12.json')).toHaveLength(1)
  })

  it('answers 404 for the day of an unknown flat', async () => {
    expect((await api('GET', 'day?date=2026-12-25&flatId=nope')).status).toBe(404)
  })
})
