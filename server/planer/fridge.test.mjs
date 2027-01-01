// id: ADR-2026-12-25-qth
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { startPlanner } from './test-harness.mjs'

let app
let home
const fridge = (method, ingredient, body, flatId = home.id) =>
  app.call(method, `/api/planer/flats/${flatId}/fridge/${encodeURIComponent(ingredient)}`, body)
const stored = () => app.json('flats.json')[0].fridgeContents

beforeEach(async () => {
  app = await startPlanner()
  home = await app.create('flats', { name: 'Nord', type: 'home' })
})
afterEach(() => app.stop())

describe('rule 4: one ingredient of a fridge for each write', () => {
  it('adds an ingredient and leaves the others and the flat as they are', async () => {
    await fridge('PUT', 'Milch', { quantity: '1', unit: 'l', expiresAt: '2027-01-05' })
    const answer = await fridge('PUT', 'Mehl 405/550 & Öl', {})
    expect(answer).toMatchObject({ status: 200, body: { ingredient: 'Mehl 405/550 & Öl' } })
    expect(app.json('flats.json')[0]).toEqual({
      ...home,
      fridgeContents: [
        { ingredient: 'Milch', quantity: '1', unit: 'l', expiresAt: '2027-01-05' },
        { ingredient: 'Mehl 405/550 & Öl' },
      ],
    })
  })

  it('replaces the ingredient of the same name, and keeps the day it was added', async () => {
    const fridgeContents = [
      { ingredient: 'Milch', quantity: '1', unit: 'l', addedAt: '2027-01-01' },
      { ingredient: ' MILCH ' },
      { ingredient: 'Reis' },
    ]
    await app.call('PUT', `/api/planer/flats/${home.id}`, { fridgeContents })
    await fridge('PUT', ' milch ', { quantity: '2' })
    expect(stored()).toEqual([{ ingredient: 'Reis' }, { ingredient: 'milch', quantity: '2', addedAt: '2027-01-01' }])
  })

  it('removes one ingredient, and answers 404 when it is gone', async () => {
    await fridge('PUT', 'Milch', {})
    await fridge('PUT', 'Reis', {})
    expect((await fridge('DELETE', 'milch')).status).toBe(204)
    expect(stored()).toEqual([{ ingredient: 'Reis' }])
    expect(await fridge('DELETE', 'Milch')).toMatchObject({
      status: 404,
      body: { error: 'Diese Zutat ist nicht mehr im Kühlschrank.' },
    })
  })

  it('answers 404 for an unknown flat', async () => {
    for (const answer of [await fridge('PUT', 'Milch', {}, 'x'), await fridge('DELETE', 'Milch', undefined, 'x')])
      expect(answer).toMatchObject({ status: 404, body: { error: 'Diese Wohnung gibt es nicht mehr.' } })
  })
})

describe('rule 5: checks of a fridge', () => {
  it.each([
    [' ', {}, 'ingredient darf nicht leer sein'],
    ['x'.repeat(201), {}, 'ingredient darf höchstens 200 Zeichen haben'],
    ['Milch', { expiresAt: 'bald' }, 'expiresAt muss ein Datum im Format JJJJ-MM-TT sein'],
    [
      'Milch',
      { expiresAt: '2027-02-30' },
      'expiresAt muss ein Tag zwischen 1900 und 2999 sein, den es im Kalender gibt',
    ],
    ['Milch', { addedAt: '2027-01-01' }, 'addedAt ist ein unbekanntes Feld'],
  ])('refuses a misfit', async (ingredient, body, error) => {
    expect(await fridge('PUT', ingredient, body)).toMatchObject({ status: 400, body: { error } })
    expect(stored()).toEqual([])
  })

  it('refuses a name that is too long to be stored, also for a delete', async () => {
    expect(await fridge('DELETE', 'x'.repeat(201))).toMatchObject({
      status: 400,
      body: { error: 'ingredient darf höchstens 200 Zeichen haben' },
    })
  })

  it('holds 500 ingredients, and still changes one of them when it is full', async () => {
    const fridgeContents = Array.from({ length: 500 }, (_, n) => ({ ingredient: `Zutat ${n}` }))
    await app.call('PUT', `/api/planer/flats/${home.id}`, { fridgeContents })
    expect(await fridge('PUT', 'Milch', {})).toMatchObject({
      status: 400,
      body: { error: 'Ein Kühlschrank fasst höchstens 500 Zutaten. Entferne zuerst eine.' },
    })
    expect((await fridge('PUT', 'Zutat 7', { quantity: '3' })).status).toBe(200)
    expect(stored()).toHaveLength(500)
  })
})

describe('the shopping list', () => {
  it('leaves out what is in the fridge, and names the other flat to bring it from', async () => {
    const kim = await app.create('persons', { name: 'Kim' })
    const away = await app.create('flats', { name: 'Reise', type: 'travel' })
    await app.call('PUT', `/api/planer/presence/2026-12-25/${kim.id}`, { flatId: home.id })
    const ingredients = ['Reis', 'Milch'].map((name) => ({ name, quantity: '1', unit: '' }))
    await app.call('PUT', `/api/planer/mealplans/2026-12-25/${home.id}`, {
      meals: [{ id: 'm1', type: 'dinner', ingredients }],
    })
    const list = async () =>
      (await app.call('GET', '/api/planer/shopping?date=2026-12-25')).body.items.map(
        ({ ingredient, acquisitionType, sourceFlatId }) => [ingredient, acquisitionType, sourceFlatId],
      )

    await fridge('PUT', 'reis', {})
    await fridge('PUT', 'Milch', {}, away.id)
    expect(await list()).toEqual([['Milch', 'carryFromTravel', away.id]])

    await fridge('DELETE', 'reis')
    await fridge('DELETE', 'Milch', undefined, away.id)
    expect(await list()).toEqual([
      ['Reis', 'buyFresh', undefined],
      ['Milch', 'buyFresh', undefined],
    ])
  })
})
