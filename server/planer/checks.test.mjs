// id: ADR-2026-12-25-qth
import { existsSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { startPlanner } from './test-harness.mjs'

let app
const api = (method, pathname, body) => app.call(method, `/api/planer/${pathname}`, body)

beforeEach(async () => {
  app = await startPlanner()
})
afterEach(() => app.stop())

describe('rule 5: checks', () => {
  it.each([
    ['persons', {}, 'name fehlt'],
    ['persons', { name: '  ' }, 'name darf nicht leer sein'],
    ['persons', { name: 'Kim', foo: 'Geheim' }, 'foo ist ein unbekanntes Feld'],
    ['persons', { name: 'Kim', color: 'Geheim' }, 'color muss eine Farbe im Format #RRGGBB sein'],
    ['persons', { name: 'x'.repeat(201) }, 'name darf höchstens 200 Zeichen haben'],
    ['persons', [], 'Die Anfrage muss ein Objekt sein'],
    ['flats', { name: 'A', type: 'Geheim' }, 'type muss einer dieser Werte sein: home, travel'],
    ['recipes', { title: 'A', ingredients: 'Geheim' }, 'ingredients muss eine Liste sein'],
    ['recipes', { title: 'A', ingredients: [{ name: 'a' }] }, 'ingredients[0].quantity fehlt'],
    ['recipes', { title: 'A', ingredients: [], servings: 101 }, 'servings darf höchstens 100 sein'],
  ])('answers 400 and names the field: %s %j', async (list, body, error) => {
    const answer = await api('POST', list, body)
    expect(answer.status).toBe(400)
    expect(answer.body).toEqual({ error })
    expect(answer.text).not.toContain('Geheim')
    expect(existsSync(app.dir)).toBe(false)
  })

  it('names a nested field and an empty patch', async () => {
    expect((await api('PUT', 'mealplans/2026-12-25/x', { meals: [{ id: 'm', type: 'lunch' }] })).body.error).toBe(
      'meals[0].ingredients fehlt',
    )
    expect((await api('PUT', 'persons/x', {})).body.error).toBe('Die Anfrage muss mindestens ein Feld enthalten')
  })

  it('refuses days that the calendar does not have', async () => {
    const flat = await app.create('flats', { name: 'A', type: 'home' })
    const bad = '2026-02-30'
    for (const [method, pathname, body] of [
      ['GET', `week?date=${bad}`],
      ['GET', 'week'],
      ['GET', `day?date=${bad}&flatId=${flat.id}`],
      ['GET', 'day?date=2026-12-25'],
      ['GET', `shopping?date=${bad}`],
      ['PUT', `presence/${bad}/x`, { flatId: flat.id }],
      ['DELETE', `presence/2026-13-01/x`],
      ['PUT', `mealplans/${bad}/${flat.id}`, { meals: [] }],
      ['POST', `mealplans/${bad}/${flat.id}/meals`, { recipeId: 'x', type: 'lunch' }],
      ['POST', 'trips', { flatId: flat.id, startDate: bad, endDate: '2026-03-01' }],
      ['POST', 'trips', { flatId: flat.id, startDate: '2026-03-02', endDate: '2026-03-01' }],
    ]) {
      expect((await api(method, pathname, body)).status, pathname).toBe(400)
    }
    const trip = await app.create('trips', { flatId: flat.id, startDate: '2026-03-01', endDate: '2026-03-02' })
    expect((await api('PUT', `trips/${trip.id}`, { startDate: '2026-03-03' })).body.error).toBe(
      'endDate darf nicht vor startDate liegen',
    )
  })

  it('accepts days of the years 1900 to 2999 only', async () => {
    for (const date of ['9999-12-31', '0000-01-01', '1899-12-31', '3000-01-01']) {
      for (const pathname of [`week?date=${date}`, `shopping?date=${date}`]) {
        const answer = await api('GET', pathname)
        expect([answer.status, answer.body], pathname).toEqual([
          400,
          { error: 'date muss ein Datum im Format JJJJ-MM-TT sein' },
        ])
      }
    }
    for (const date of ['1900-01-01', '2999-12-31']) {
      expect((await api('GET', `week?date=${date}`)).status, date).toBe(200)
      expect((await api('GET', `shopping?date=${date}`)).status, date).toBe(200)
    }
  })

  it('refuses a body that a form of another page can send', async () => {
    for (const headers of [{}, { 'content-type': 'text/plain' }]) {
      const answer = await app.call('POST', '/api/planer/persons', { name: 'Kim' }, headers)
      expect(answer.status).toBe(400)
    }
    expect(existsSync(app.dir)).toBe(false)
  })

  it('answers 413 above 1 MB and 400 for no JSON', async () => {
    const large = await api('POST', 'persons', JSON.stringify({ name: 'x'.repeat(3_000_000) }))
    expect(large.status).toBe(413)
    expect(large.body).toEqual({ error: 'Die Anfrage ist zu groß.' })
    const limit = `{"name":"Kim"}`.padEnd(1_000_000, ' ')
    expect((await api('POST', 'persons', limit)).status).toBe(201)
    expect((await api('POST', 'persons', `${limit} `)).status).toBe(413)
    const broken = await api('POST', 'persons', '{')
    expect(broken.status).toBe(400)
    expect(broken.body).toEqual({ error: 'Die Anfrage enthält kein gültiges JSON.' })
  })

  it('refuses a 51st meal from a recipe and keeps the plan readable', async () => {
    const flat = await app.create('flats', { name: 'A', type: 'home' })
    const soup = await app.create('recipes', { title: 'Suppe', ingredients: [] })
    const meals = Array.from({ length: 50 }, (_, i) => ({ id: `m${i}`, type: 'snack', ingredients: [] }))
    await api('PUT', `mealplans/2026-12-25/${flat.id}`, { meals })
    const answer = await api('POST', `mealplans/2026-12-25/${flat.id}/meals`, { recipeId: soup.id, type: 'lunch' })
    expect(answer.status).toBe(400)
    expect(app.json('mealplan_2026-12.json')[0].meals).toHaveLength(50)
  })
})

describe('routes', () => {
  it('answers 404 JSON below /api/, 405 for a wrong method, and 400 for a bad escape', async () => {
    for (const pathname of ['/api/nothing', '/api/planer/nothing', '/api/planer', '/api/planer/persons/a/b']) {
      const answer = await app.call('GET', pathname)
      expect(answer.status, pathname).toBe(404)
      expect(answer.body).toEqual({ error: 'not-found' })
    }
    for (const [method, pathname] of [
      ['PATCH', 'persons'],
      ['GET', 'persons/x'],
      ['DELETE', 'week'],
      ['OPTIONS', 'week'],
    ]) {
      const answer = await api(method, pathname)
      expect(answer.status, `${method} ${pathname}`).toBe(405)
      expect(answer.body).toEqual({ error: 'method' })
    }
    expect((await app.call('HEAD', '/api/planer/persons')).status).toBe(405)
    expect((await api('DELETE', 'persons/%zz')).status).toBe(400)
  })

  it('decodes a path parameter', async () => {
    app.plant('persons.json', '[{"id":"a b","name":"Kim","color":"#000000"}]')
    expect((await api('PUT', 'persons/a%20b', { name: 'Alex' })).status).toBe(200)
  })
})

// id: ADR-2026-12-25-qth
describe('rule 12: a write names only known records', () => {
  const date = '2026-12-25'
  let kim
  let flat
  let recipe
  beforeEach(async () => {
    kim = await app.create('persons', { name: 'Kim' })
    flat = await app.create('flats', { name: 'A', type: 'home' })
    recipe = await app.create('recipes', { title: 'Suppe', ingredients: [] })
  })
  const meal = (extra) => ({ id: 'm', type: 'dinner', ingredients: [], ...extra })
  const plan = (day, extra) => api('PUT', `mealplans/${day}/${flat.id}`, { meals: [meal(extra)] })

  it.each([
    [{ tripId: 'nope' }, 'Diese Reise gibt es nicht mehr.'],
    [{ travelOriginFlatId: 'nope' }, 'Diese Wohnung gibt es nicht mehr.'],
  ])('refuses a presence with an unknown reference: %j', async (extra, error) => {
    const answer = await api('PUT', `presence/${date}/${kim.id}`, { flatId: flat.id, ...extra })
    expect([answer.status, answer.body]).toEqual([400, { error }])
    expect(existsSync(app.file('presence_2026-12.json'))).toBe(false)
  })

  it.each([
    [{ plannedBy: 'nope' }, 'Diese Person gibt es nicht mehr.'],
    [{ recipeId: 'nope' }, 'Dieses Rezept gibt es nicht mehr.'],
  ])('refuses a meal plan with an unknown reference: %j', async (extra, error) => {
    const answer = await plan(date, extra)
    expect([answer.status, answer.body]).toEqual([400, { error }])
    expect(existsSync(app.file('mealplan_2026-12.json'))).toBe(false)
  })

  it('saves a day again after its recipe was deleted, but takes that recipe to no other day', async () => {
    expect((await plan(date, { recipeId: recipe.id, plannedBy: kim.id })).status).toBe(200)
    expect((await api('DELETE', `recipes/${recipe.id}`)).status).toBe(204)
    expect((await plan(date, { recipeId: recipe.id, plannedBy: kim.id })).status).toBe(200)
    expect((await plan('2026-12-26', { recipeId: recipe.id })).status).toBe(400)
  })
})
