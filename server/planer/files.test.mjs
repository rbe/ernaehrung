// id: ADR-2026-12-25-qth
import { existsSync, mkdirSync, readdirSync, statSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { sendChecked } from './planner-api.mjs'
import { startPlanner } from './test-harness.mjs'

let app
let log

beforeEach(async () => {
  app = await startPlanner()
  log = vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(async () => {
  log.mockRestore()
  await app.stop()
})

const damaged = (name, reason) =>
  `Die Datei ${name} ist beschädigt (${reason}) und wurde nicht verändert. Bitte reparieren oder aus einer Sicherung wiederherstellen.`

describe('rule 1: storage', () => {
  it('keeps the folder with mode 0700 and each file with mode 0600, and no temporary file', async () => {
    const flat = await app.create('flats', { name: 'Nord', type: 'home' })
    const person = await app.create('persons', { name: 'Kim' })
    await app.call('PUT', `/api/planer/presence/2026-12-25/${person.id}`, { flatId: flat.id })
    expect(statSync(app.dir).mode & 0o777).toBe(0o700)
    expect(readdirSync(app.dir).sort()).toEqual(['flats.json', 'persons.json', 'presence_2026-12.json'])
    for (const name of readdirSync(app.dir)) expect(statSync(app.file(name)).mode & 0o777, name).toBe(0o600)
  })
})

describe('rule 2: safe files', () => {
  it('reads a missing file as empty and writes nothing on a GET', async () => {
    for (const list of ['persons', 'profiles', 'flats', 'trips', 'recipes']) {
      expect((await app.call('GET', `/api/planer/${list}`)).body).toEqual([])
    }
    expect((await app.call('GET', '/api/planer/onboarding')).body).toEqual({
      currentStep: 'persons',
      status: 'pending',
    })
    expect((await app.call('GET', '/api/planer/week?date=2026-12-25')).status).toBe(200)
    expect(existsSync(app.dir)).toBe(false)
  })

  it.each([
    ['not JSON', '[{"name":"Geheim",}', 'kein gültiges JSON'],
    ['another shape', '{"name":"Geheim"}', 'unerwarteter Inhalt'],
    ['a record of another shape', '[{"name":"Geheim"}]', 'unerwarteter Inhalt'],
  ])('answers 500 with the file name for %s, and leaves every byte', async (_, content, reason) => {
    app.plant('persons.json', content)
    for (const [method, pathname, body] of [
      ['GET', '/api/planer/persons'],
      ['POST', '/api/planer/persons', { name: 'Kim' }],
      ['PUT', '/api/planer/persons/x', { name: 'Kim' }],
      ['DELETE', '/api/planer/persons/x'],
    ]) {
      const answer = await app.call(method, pathname, body)
      expect(answer.status).toBe(500)
      expect(answer.body).toEqual({ error: damaged('persons.json', reason) })
    }
    expect(app.text('persons.json')).toBe(content)
    expect(log.mock.calls.flat().join('\n')).not.toContain('Geheim')
  })

  it('stops the delete of a person before the first write when a later file is broken', async () => {
    const person = await app.create('persons', { name: 'Kim' })
    const flat = await app.create('flats', { name: 'Nord', type: 'home', defaultOccupants: [person.id] })
    await app.call('PUT', `/api/planer/presence/2026-12-25/${person.id}`, { flatId: flat.id })
    app.plant('recipes.json', 'kaputt')
    const before = [app.text('presence_2026-12.json'), app.text('flats.json'), app.text('persons.json')]
    const answer = await app.call('DELETE', `/api/planer/persons/${person.id}`)
    expect(answer.body.error).toBe(damaged('recipes.json', 'kein gültiges JSON'))
    expect([app.text('presence_2026-12.json'), app.text('flats.json'), app.text('persons.json')]).toEqual(before)
  })

  it('answers the fixed text for another read failure, and logs no path of the data', async () => {
    app.plant('persons.json', '[]')
    mkdirSync(app.file('flats.json'))
    const answer = await app.call('GET', '/api/planer/flats')
    expect(answer.status).toBe(500)
    expect(answer.body).toEqual({ error: 'Der Planer konnte die Anfrage nicht ausführen.' })
    expect(log).toHaveBeenCalledTimes(1)
    expect(log.mock.calls[0][0]).toContain('EISDIR')
    expect(log.mock.calls[0][0]).not.toContain(app.root)
  })

  it('answers 500 for an onboarding file with an unknown step', async () => {
    app.plant('onboarding.json', '{"currentStep":"Geheim"}')
    const answer = await app.call('GET', '/api/planer/onboarding')
    expect(answer.status).toBe(500)
    expect(log.mock.calls.flat().join('\n')).not.toContain('Geheim')
  })

  it('answers 500 and logs only schema path and keyword when an answer misses the contract', () => {
    const res = { setHeader: vi.fn(), end: vi.fn() }
    const answer = { status: 200, body: { currentStep: 'Geheim', status: 'pending' } }
    sendChecked(res, 'get', '/api/planer/onboarding', answer)
    expect(res.statusCode).toBe(500)
    expect(res.end).toHaveBeenCalledWith(JSON.stringify({ error: 'Der Planer konnte die Anfrage nicht ausführen.' }))
    expect(log.mock.calls).toEqual([
      [
        'Planer: Antwort 200 passt nicht zum Vertrag (get /api/planer/onboarding): ' +
          '#/properties/currentStep/enum enum',
      ],
    ])
  })

  it('logs the file name of a write that the planner refuses', async () => {
    // 50 likes are full, so the vote of one more person makes a list that the next read refuses.
    const persons = Array.from({ length: 51 }, (_, n) => ({ id: `p${n}`, name: 'Geheim', color: '#000000' }))
    app.plant('persons.json', JSON.stringify(persons))
    const soup = await app.create('recipes', { title: 'Suppe', ingredients: [] })
    const full = { ...app.json('recipes.json')[0], likes: persons.slice(0, 50).map((p) => p.id) }
    app.plant('recipes.json', JSON.stringify([full]))
    const answer = await app.call('PUT', `/api/planer/recipes/${soup.id}/votes/p50`, { vote: 'like' })
    expect(answer.status).toBe(500)
    const text = log.mock.calls.flat().join('\n')
    expect(text).toMatch(/^Planer: refused to write a misfit into recipes\.json\n {4}at /)
    expect(text).not.toContain('Geheim')
    expect(text).not.toContain(app.root)
  })
})
