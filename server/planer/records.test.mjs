// id: ADR-2026-12-25-qth
import { existsSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { seedStarterProfiles } from './starter-profiles.mjs'
import { createPlannerFiles } from './files.mjs'
import { startPlanner } from './test-harness.mjs'

let app
const api = (method, pathname, body) => app.call(method, `/api/planer/${pathname}`, body)

beforeEach(async () => {
  app = await startPlanner()
})
afterEach(() => app.stop())

describe('rule 3: persons', () => {
  it('gives each new person the first unused colour and wraps around', async () => {
    const colors = []
    for (let i = 0; i < 7; i += 1) colors.push((await app.create('persons', { name: ` P${i} ` })).color)
    expect(colors).toEqual(['#4f46e5', '#0f766e', '#b45309', '#be185d', '#15803d', '#1d4ed8', '#4f46e5'])
    expect(app.json('persons.json')[0].name).toBe('P0')
  })

  it('takes a deleted person out of presence, profiles, trips, flats, and votes', async () => {
    const kim = await app.create('persons', { name: 'Kim' })
    const alex = await app.create('persons', { name: 'Alex' })
    const both = [kim.id, alex.id]
    const flat = await app.create('flats', { name: 'Nord', type: 'home', defaultOccupants: both })
    await app.create('profiles', { name: 'Alles', assignedTo: both })
    await app.create('trips', { flatId: flat.id, startDate: '2026-12-01', endDate: '2026-12-02', persons: both })
    const soup = await app.create('recipes', { title: 'Suppe', ingredients: [] })
    const stew = await app.create('recipes', { title: 'Eintopf', ingredients: [] })
    await api('PUT', `recipes/${soup.id}/votes/${kim.id}`, { vote: 'like' })
    await api('PUT', `recipes/${stew.id}/votes/${kim.id}`, { vote: 'skip' })
    for (const date of ['2026-11-30', '2026-12-25']) {
      for (const id of both) await api('PUT', `presence/${date}/${id}`, { flatId: flat.id })
    }

    expect((await api('DELETE', `persons/${kim.id}`)).status).toBe(204)

    for (const name of ['presence_2026-11.json', 'presence_2026-12.json']) {
      expect(app.json(name).map((row) => row.personId)).toEqual([alex.id])
    }
    expect(app.json('flats.json')[0].defaultOccupants).toEqual([alex.id])
    expect(app.json('profiles.json')[0].assignedTo).toEqual([alex.id])
    expect(app.json('trips.json')[0].persons).toEqual([alex.id])
    expect(app.json('recipes.json').flatMap((r) => [...r.likes, ...r.skips])).toEqual([])
    expect(app.json('persons.json').map((p) => p.id)).toEqual([alex.id])
    expect((await api('DELETE', `persons/${kim.id}`)).status).toBe(404)
  })
})

describe('rule 4: one record for each write', () => {
  it('creates, changes, and deletes one record, and answers 404 for an unknown id', async () => {
    const inputs = {
      persons: [{ name: 'Kim' }, { name: 'Alex' }],
      profiles: [{ name: 'A' }, { name: 'B' }],
      flats: [
        { name: 'A', type: 'home' },
        { name: 'B', type: 'travel' },
      ],
      recipes: [
        { title: 'A', ingredients: [] },
        { title: 'B', ingredients: [] },
      ],
    }
    for (const [list, [first, second]] of Object.entries(inputs)) {
      const a = await app.create(list, first)
      const b = await app.create(list, second)
      const key = list === 'recipes' ? 'title' : 'name'
      const changed = await api('PUT', `${list}/${a.id}`, { [key]: ' Neu ' })
      expect(changed.status, list).toBe(200)
      expect(changed.body).toEqual({ ...a, [key]: 'Neu' })
      expect((await api('GET', list)).body).toEqual([changed.body, b])
      expect((await api('PUT', `${list}/nope`, { [key]: 'x' })).status).toBe(404)
      expect((await api('DELETE', `${list}/nope`)).status).toBe(404)
      expect((await api('DELETE', `${list}/${b.id}`)).status).toBe(204)
      expect((await api('GET', list)).body).toEqual([changed.body])
    }
  })

  it('fills the defaults and keeps one primary flat', async () => {
    const first = await app.create('flats', { name: 'A', type: 'home', isPrimary: true })
    expect(first).toMatchObject({ isPrimary: true, defaultOccupants: [], fridgeContents: [] })
    const second = await app.create('flats', { name: 'B', type: 'home' })
    expect(second.isPrimary).toBe(false)
    await api('PUT', `flats/${second.id}`, { isPrimary: true })
    expect((await api('GET', 'flats')).body.map((f) => f.isPrimary)).toEqual([false, true])
    await app.create('flats', { name: 'C', type: 'home', isPrimary: true })
    expect((await api('GET', 'flats')).body.map((f) => f.isPrimary)).toEqual([false, false, true])
    expect(await app.create('profiles', { name: 'A' })).toMatchObject({
      tags: [],
      allowedCategories: [],
      complexityRange: 2,
      maxPrepTimeMins: null,
      isDefault: false,
    })
    expect(await app.create('recipes', { title: 'A', ingredients: [] })).toMatchObject({
      sourceType: 'userCreated',
      prepTimeMins: 15,
      cookTimeMins: 20,
      servings: 2,
      steps: [],
      likes: [],
      usageHistory: [],
    })
    expect(
      await app.create('trips', { flatId: first.id, startDate: '2026-12-01', endDate: '2026-12-01' }),
    ).toMatchObject({ persons: [], kitchenCapability: 'full' })
  })

  it('keeps both of two writes on one month', async () => {
    const flat = await app.create('flats', { name: 'Nord', type: 'home' })
    const kim = await app.create('persons', { name: 'Kim' })
    const alex = await app.create('persons', { name: 'Alex' })
    await Promise.all([
      api('PUT', `presence/2026-12-25/${kim.id}`, { flatId: flat.id }),
      api('PUT', `presence/2026-12-25/${alex.id}`, { flatId: flat.id }),
    ])
    expect(app.json('presence_2026-12.json')).toHaveLength(2)
    const meals = [{ id: 'm1', type: 'lunch', ingredients: [] }]
    await api('PUT', `mealplans/2026-12-25/${flat.id}`, { meals })
    await api('PUT', `mealplans/2026-12-26/${flat.id}`, { meals })
    expect(app.json('mealplan_2026-12.json')).toHaveLength(2)
    expect((await api('PUT', `mealplans/2026-12-25/${flat.id}`, { meals: [] })).body).toEqual({
      date: '2026-12-25',
      flatId: flat.id,
      meals: [],
    })
    expect(app.json('mealplan_2026-12.json').map((p) => p.date)).toEqual(['2026-12-26'])
  })

  it('replaces the flat of a person on a day, and deletes a presence once', async () => {
    const north = await app.create('flats', { name: 'Nord', type: 'home' })
    const south = await app.create('flats', { name: 'Süd', type: 'home' })
    const kim = await app.create('persons', { name: 'Kim' })
    await api('PUT', `presence/2026-12-25/${kim.id}`, { flatId: north.id })
    const moved = await api('PUT', `presence/2026-12-25/${kim.id}`, { flatId: south.id })
    expect(moved.body).toEqual({ personId: kim.id, date: '2026-12-25', flatId: south.id })
    expect(app.json('presence_2026-12.json')).toEqual([moved.body])
    expect((await api('DELETE', `presence/2026-12-25/${kim.id}`)).status).toBe(204)
    expect((await api('DELETE', `presence/2026-12-25/${kim.id}`)).status).toBe(404)
  })

  it('votes like or skip, never both, and takes a vote back', async () => {
    const kim = await app.create('persons', { name: 'Kim' })
    const soup = await app.create('recipes', { title: 'Suppe', ingredients: [] })
    const vote = async (value) => (await api('PUT', `recipes/${soup.id}/votes/${kim.id}`, { vote: value })).body
    await vote('like')
    expect(await vote('like')).toMatchObject({ likes: [kim.id], skips: [] })
    expect(await vote('skip')).toMatchObject({ likes: [], skips: [kim.id] })
    expect(await vote(null)).toMatchObject({ likes: [], skips: [] })
    expect((await api('PUT', `recipes/nope/votes/${kim.id}`, { vote: 'like' })).status).toBe(404)
    expect((await api('PUT', `recipes/${soup.id}/votes/nope`, { vote: 'like' })).status).toBe(404)
  })

  it('refuses unknown references: 404 in the path, 400 in the body', async () => {
    const flat = await app.create('flats', { name: 'Nord', type: 'home' })
    const kim = await app.create('persons', { name: 'Kim' })
    const gone = { error: 'Diese Wohnung gibt es nicht mehr.' }
    const day = '2026-12-25'
    const cases = [
      ['PUT', `presence/${day}/nope`, { flatId: flat.id }, 404],
      ['PUT', `presence/${day}/${kim.id}`, { flatId: 'nope' }, 400],
      ['PUT', `mealplans/${day}/nope`, { meals: [] }, 404],
      ['POST', `mealplans/${day}/nope/meals`, { recipeId: 'nope', type: 'lunch' }, 404],
      ['POST', `mealplans/${day}/${flat.id}/meals`, { recipeId: 'nope', type: 'lunch' }, 400],
      ['POST', 'trips', { flatId: 'nope', startDate: day, endDate: day }, 400],
    ]
    for (const [method, pathname, body, status] of cases) {
      expect((await api(method, pathname, body)).status, pathname).toBe(status)
    }
    expect((await api('PUT', `presence/${day}/${kim.id}`, { flatId: 'nope' })).body).toEqual(gone)
  })

  it('plans a recipe: copies title and ingredients, names who is there, and notes the use', async () => {
    const flat = await app.create('flats', { name: 'Nord', type: 'home' })
    const kim = await app.create('persons', { name: 'Kim' })
    const ingredients = [{ name: 'Reis', quantity: '200', unit: 'g', isOptional: true }]
    const soup = await app.create('recipes', { title: 'Suppe', ingredients })
    await api('PUT', `presence/2026-12-25/${kim.id}`, { flatId: flat.id })
    const planned = await api('POST', `mealplans/2026-12-25/${flat.id}/meals`, { recipeId: soup.id, type: 'dinner' })
    expect(planned.status).toBe(201)
    expect(planned.body.meals).toEqual([
      {
        id: expect.any(String),
        type: 'dinner',
        name: 'Suppe',
        recipeId: soup.id,
        plannedBy: kim.id,
        ingredients: [{ name: 'Reis', quantity: '200', unit: 'g' }],
      },
    ])
    expect(app.json('recipes.json')[0].usageHistory).toEqual([
      { date: '2026-12-25', flatId: flat.id, mealType: 'dinner' },
    ])
    const again = await api('POST', `mealplans/2026-12-26/${flat.id}/meals`, { recipeId: soup.id, type: 'lunch' })
    expect(again.body.meals[0]).not.toHaveProperty('plannedBy')
  })

  it('changes the guided setup field by field', async () => {
    expect((await api('PUT', 'onboarding', { status: 'skipped' })).body).toEqual({
      currentStep: 'persons',
      status: 'skipped',
    })
    expect((await api('PUT', 'onboarding', { currentStep: 'done' })).body.status).toBe('skipped')
  })
})

describe('rule 8: starter profiles', () => {
  it('writes four profiles only when profiles.json is missing', async () => {
    expect(existsSync(app.file('profiles.json'))).toBe(false)
    expect(app.planner.seed()).toBe(true)
    const profiles = (await api('GET', 'profiles')).body
    expect(profiles.map((p) => p.name)).toEqual(['Alles', 'Vegetarisch', 'Vegan', 'TCM'])
    expect(app.planner.seed()).toBe(false)
    expect((await api('GET', 'profiles')).body).toEqual(profiles)
  })

  it('leaves an empty list and a broken file as they are', () => {
    for (const content of ['[]', 'kaputt']) {
      app.plant('profiles.json', content)
      expect(seedStarterProfiles(createPlannerFiles(app.dir))).toBe(false)
      expect(app.text('profiles.json')).toBe(content)
    }
  })
})
