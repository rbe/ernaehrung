// id: ADR-2026-12-25-qth
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { startPlanner } from './test-harness.mjs'

let app
beforeEach(async () => {
  app = await startPlanner()
})
afterEach(() => app.stop())

const linked = (id) => app.call('GET', `/persons?id=${encodeURIComponent(id)}`)
const change = (id, patch) => app.call('PUT', `/api/planer/persons/${id}`, patch)

describe('rule 13: a person links to a person of OrgMe', () => {
  it('answers the linked persons ordered by name, and none without a link', async () => {
    expect((await linked('e1')).body).toEqual({ persons: [] })
    await app.create('persons', { name: 'Zoe', orgmePerson: 'e1' })
    const anna = await app.create('persons', { name: 'Ärne' })
    await app.create('persons', { name: 'Ben', orgmePerson: 'e2' })
    await change(anna.id, { orgmePerson: 'e1' })
    const row = (title) => ({ title, text: 'Person im Essensplaner', href: 'personen' })
    expect((await linked('e1')).body).toEqual({ persons: [row('Ärne'), row('Zoe')] })
  })

  it('keeps the link on another change, and null removes only the link', async () => {
    const { id } = await app.create('persons', { name: 'Kim', orgmePerson: 'e1' })
    expect((await change(id, { name: 'Kimi' })).body.orgmePerson).toBe('e1')
    const unlinked = await change(id, { orgmePerson: null })
    expect(unlinked.status).toBe(200)
    expect(app.json('persons.json')).toEqual([{ id, name: 'Kimi', color: unlinked.body.color }])
  })

  it('takes an id of 1 to 200 characters', async () => {
    const { id } = await app.create('persons', { name: 'Kim' })
    for (const orgmePerson of ['', ' ', 'x'.repeat(201), 7]) {
      expect((await change(id, { orgmePerson })).status).toBe(400)
    }
    expect((await change(id, { orgmePerson: 'x'.repeat(200) })).status).toBe(200)
    expect((await change('nobody', { orgmePerson: 'e1' })).status).toBe(404)
    expect((await app.call('GET', '/persons')).status).toBe(400)
    expect((await linked('')).status).toBe(400)
    expect((await linked('x'.repeat(201))).status).toBe(400)
    expect((await linked('x'.repeat(200))).body.persons).toHaveLength(1)
    expect((await app.call('POST', '/persons?id=e1', {})).status).toBe(405)
  })
})
