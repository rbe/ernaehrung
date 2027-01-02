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
    const zoe = await app.create('persons', { name: 'Zoe', orgmePerson: 'e1' })
    const anna = await app.create('persons', { name: 'Ärne' })
    await app.create('persons', { name: 'Ben', orgmePerson: 'e2' })
    await change(anna.id, { orgmePerson: 'e1' })
    const row = (key, title) => ({ key, title, text: 'Person im Essensplaner', href: 'personen' })
    expect((await linked('e1')).body).toEqual({ persons: [row(anna.id, 'Ärne'), row(zoe.id, 'Zoe')] })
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

describe('rule 13: OrgMe lists the links and changes one', () => {
  const links = async () => (await app.call('GET', '/person-links')).body.links
  const changeLink = (body) => app.call('POST', '/person-links', body)

  it('lists every link ordered by name, and no person without a link', async () => {
    expect(await links()).toEqual([])
    const zoe = await app.create('persons', { name: 'Zoe', orgmePerson: 'e1' })
    await app.create('persons', { name: 'Kim' })
    const ben = await app.create('persons', { name: 'Ben', orgmePerson: 'e2' })
    const row = (key, title, person) => ({ key, title, person, text: 'Person im Essensplaner', href: 'personen' })
    expect(await links()).toEqual([row(ben.id, 'Ben', 'e2'), row(zoe.id, 'Zoe', 'e1')])
  })

  it('moves a link to another person of OrgMe, and removes it', async () => {
    const { id: key } = await app.create('persons', { name: 'Kim', orgmePerson: 'e1' })
    expect((await changeLink({ key, person: 'e1', to: 'e2' })).status).toBe(204)
    expect((await links()).map(({ person }) => person)).toEqual(['e2'])
    expect((await changeLink({ key, person: 'e2' })).status).toBe(204)
    expect(await links()).toEqual([])
    expect(app.json('persons.json')[0]).not.toHaveProperty('orgmePerson')
  })

  it('changes nothing when the link is another one now, or when the person is unknown', async () => {
    const { id: key } = await app.create('persons', { name: 'Kim', orgmePerson: 'e2' })
    expect((await changeLink({ key, person: 'e1' })).status).toBe(409)
    expect((await changeLink({ key, person: 'e1', to: 'e3' })).status).toBe(409)
    expect((await changeLink({ key: 'nobody', person: 'e2' })).status).toBe(404)
    expect((await links()).map(({ person }) => person)).toEqual(['e2'])
  })

  it('refuses a body with a missing or wrong field', async () => {
    const { id: key } = await app.create('persons', { name: 'Kim', orgmePerson: 'e1' })
    const long = 'x'.repeat(201)
    for (const body of [{ key }, { person: 'e1' }, { key, person: '' }, { key, person: long }]) {
      expect((await changeLink(body)).status).toBe(400)
    }
    for (const to of ['', ' ', null, 7, long]) {
      expect((await changeLink({ key, person: 'e1', to })).status).toBe(400)
    }
    expect(await links()).toHaveLength(1)
  })
})
