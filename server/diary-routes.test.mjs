// id: ADR-2026-12-29-fvt
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { analyse, normalizeDiary } from '../shared/diary.mjs'
import { startPlanner } from './planer/test-harness.mjs'

let app
const api = (method, pathname, body) => app.call(method, `/api/tagebuch/${pathname}`, body)
const file = () => path.join(app.root, 'tagebuch.json')
const stored = () => JSON.parse(readFileSync(file(), 'utf8'))
const plant = (eintraege, tage = {}) => writeFileSync(file(), JSON.stringify({ version: 1, eintraege, tage }))
const add = async (input) => (await api('POST', 'mahlzeiten', { mahlzeit: 'Mittag', ...input })).body
const foods = async (query) => (await api('GET', `mahlzeiten?${query}`)).body.eintraege.map((e) => e.essen)

beforeEach(async () => {
  app = await startPlanner()
})
afterEach(async () => {
  vi.restoreAllMocks()
  await app.stop()
})

describe('single meals', () => {
  it('adds a meal, stores every field, and answers it without the empty ones', async () => {
    const answer = await api('POST', 'mahlzeiten', {
      datum: '2026-12-01',
      mahlzeit: 'Mittag',
      essen: ' Zwiebelsuppe ',
      marker: ['zwiebel'],
      sym: { winde: 2 },
    })
    expect(answer.status).toBe(201)
    expect(answer.body).toEqual({
      id: expect.stringMatching(/^e-/),
      datum: '2026-12-01',
      mahlzeit: 'Mittag',
      essen: 'Zwiebelsuppe',
      marker: ['zwiebel'],
      sym: { winde: 2 },
    })
    const [entry] = stored().eintraege
    expect(entry).toMatchObject({ zeit: '', ort: '', zubereitung: [], sym: { voelle: null, winde: 2 } })
    expect(entry.erstellt).toBe(entry.geaendert)
    expect(normalizeDiary(stored()).eintraege).toEqual([entry])
  })

  it('changes only the given fields and symptoms, and no other meal', async () => {
    const other = await add({ datum: '2026-12-01', essen: 'Reis' })
    const meal = await add({ datum: '2026-12-01', essen: 'Brot', marker: ['vollkorn'], sym: { winde: 2 } })
    const before = stored().eintraege
    const answer = await api('PUT', `mahlzeiten/${meal.id}`, { sym: { schmerz: 1 }, beginn: 'später' })
    expect(answer.body).toEqual({ ...meal, sym: { winde: 2, schmerz: 1 }, beginn: 'später' })
    expect(stored().eintraege.find((e) => e.id === other.id)).toEqual(before[0])
    expect(stored().eintraege[1].erstellt).toBe(before[1].erstellt)
  })

  it('drops where the bread is from when no marker names bread, as the form does', async () => {
    const meal = await add({ datum: '2026-12-01', marker: ['dinkel'], backHerkunft: 'Bäcker' })
    expect(meal.backHerkunft).toBe('Bäcker')
    const answer = await api('PUT', `mahlzeiten/${meal.id}`, { marker: ['reis'] })
    expect(answer.body).not.toHaveProperty('backHerkunft')
  })

  it('deletes one meal', async () => {
    const meal = await add({ datum: '2026-12-01', essen: 'Brot' })
    await add({ datum: '2026-12-01', essen: 'Reis' })
    expect((await api('DELETE', `mahlzeiten/${meal.id}`)).status).toBe(204)
    expect(stored().eintraege.map((e) => e.essen)).toEqual(['Reis'])
  })

  it('answers 404 for an unknown meal and changes nothing', async () => {
    await add({ datum: '2026-12-01', essen: 'Reis' })
    const before = readFileSync(file(), 'utf8')
    for (const answer of [await api('PUT', 'mahlzeiten/x', { notiz: 'a' }), await api('DELETE', 'mahlzeiten/x')]) {
      expect(answer.status).toBe(404)
      expect(answer.body).toEqual({ error: 'Diesen Eintrag gibt es nicht mehr.' })
    }
    expect(readFileSync(file(), 'utf8')).toBe(before)
  })

  it.each([
    [{ datum: '2026-02-30', essen: 'Reis' }, 'datum ist kein Tag, den es im Kalender gibt'],
    [{ datum: '2026-12-01' }, 'essen oder marker fehlt'],
    [{ datum: '2026-12-01', essen: 'Reis', sym: { winde: 4 } }, 'sym.winde darf höchstens 3 sein'],
    [{ datum: '2026-12-01', essen: 'Reis', zeit: '25:00' }, 'zeit muss eine Uhrzeit im Format HH:MM sein'],
    [{ datum: '2026-12-01', essen: 'Reis', geheim: 'Geheim' }, 'geheim ist ein unbekanntes Feld'],
  ])('refuses %j', async (input, error) => {
    const answer = await api('POST', 'mahlzeiten', { mahlzeit: 'Mittag', ...input })
    expect([answer.status, answer.body]).toEqual([400, { error }])
  })

  it('changes a record with a field that the contract does not name, and keeps the field', async () => {
    plant([{ id: 'a', datum: '2026-12-01', essen: 'Brei', marker: [], sym: {}, fremd: 1 }])
    const answer = await api('PUT', 'mahlzeiten/a', { essen: 'Suppe' })
    expect([answer.status, answer.body.essen]).toEqual([200, 'Suppe'])
    expect(stored().eintraege[0]).toMatchObject({ essen: 'Suppe', fremd: 1 })
  })

  it('says that the diary is full, and stores nothing', async () => {
    plant([{ id: 'a', datum: '2026-12-01', essen: 'Brei', notiz: 'x'.repeat(5 * 1024 * 1024 - 300) }])
    const answer = await api('POST', 'mahlzeiten', { datum: '2026-12-02', mahlzeit: 'Mittag', essen: 'y'.repeat(900) })
    expect([answer.status, answer.body.error]).toEqual([413, expect.stringContaining('voll')])
    expect(stored().eintraege).toHaveLength(1)
  })

  it('makes a page with the old revision fail, so that no window undoes the change', async () => {
    const page = (await app.call('GET', '/api/tagebuch')).body
    await add({ datum: '2026-12-01', essen: 'Reis' })
    const answer = await app.call('PUT', '/api/tagebuch', { data: page.data, revision: page.revision })
    expect(answer.status).toBe(409)
  })
})

describe('the list of meals', () => {
  beforeEach(async () => {
    await add({ datum: '2026-12-01', essen: 'Brot', marker: ['vollkorn'], sym: { winde: 3 } })
    await add({ datum: '2026-12-03', essen: 'Reis', sym: { winde: 0 } })
    await add({ datum: '2026-12-02', essen: 'Suppe', marker: ['zwiebel'] })
  })

  it.each([
    ['', ['Reis', 'Suppe', 'Brot']],
    ['von=2026-12-02', ['Reis', 'Suppe']],
    ['von=2026-12-02&bis=2026-12-02', ['Suppe']],
    ['text=ZWIEBEL', ['Suppe']],
    ['marker=vollkorn', ['Brot']],
    ['staerke=1', ['Brot']],
    ['staerke=0', ['Reis', 'Brot']],
    ['offset=2', ['Brot']],
  ])('answers the newest first for „%s“', async (query, expected) => {
    expect(await foods(query)).toEqual(expected)
  })

  it.each(['von=gestern', 'bis=2026-02-30', 'marker=geheim', 'staerke=4', 'offset=-1', 'offset=a'])(
    'refuses %s',
    async (query) => {
      expect((await api('GET', `mahlzeiten?${query}`)).status).toBe(400)
    },
  )

  it('splits a long list into parts that OrgMe does not cut', async () => {
    const meals = Array.from({ length: 60 }, (_, n) => ({ id: `e${n}`, datum: '2026-12-01', notiz: 'x'.repeat(900) }))
    plant(meals)
    const seen = []
    let offset = 0
    while (offset !== null) {
      const answer = await api('GET', `mahlzeiten?offset=${offset}`)
      expect(answer.text.length).toBeLessThan(20_000)
      expect(answer.body.gesamt).toBe(60)
      seen.push(...answer.body.eintraege.map((e) => e.id))
      offset = answer.body.weiter
    }
    expect(new Set(seen).size).toBe(60)
    expect(seen).toHaveLength(60)
  })
})

describe('day reviews', () => {
  it('creates a review, changes only the given fields, and lists it', async () => {
    expect((await api('PUT', 'tage/2026-12-01', { schlaf: 'gut', anzahl: 2 })).body).toEqual({
      datum: '2026-12-01',
      schlaf: 'gut',
      anzahl: 2,
    })
    await api('PUT', 'tage/2026-12-01', { stress: '1' })
    await api('PUT', 'tage/2026-12-02', { notiz: 'müde' })
    expect((await api('GET', 'tage')).body).toEqual({
      gesamt: 2,
      weiter: null,
      tage: [
        { datum: '2026-12-02', notiz: 'müde' },
        { datum: '2026-12-01', schlaf: 'gut', anzahl: 2, stress: '1' },
      ],
    })
    expect((await api('GET', 'tage?bis=2026-12-01')).body.gesamt).toBe(1)
  })

  it('refuses a day that the calendar does not have', async () => {
    expect((await api('PUT', 'tage/2026-02-30', { schlaf: 'gut' })).status).toBe(400)
  })
})

describe('the analysis', () => {
  it('answers the numbers of the page', async () => {
    for (const n of [1, 2, 3]) {
      await add({ datum: `2026-12-0${n}`, marker: ['zwiebel'], sym: { winde: 3 }, beginn: 'später' })
      await add({ datum: `2026-12-0${n}`, essen: 'Reis', sym: { winde: n === 1 ? 1 : 0 } })
    }
    await add({ datum: '2026-12-04', essen: 'Brot' })
    const { body } = await api('GET', 'auswertung')
    expect(body).toMatchObject({ mahlzeiten: 7, bewertet: 6, mindestMahlzeiten: 3, mindestUnterschied: 0.75 })
    const [first] = analyse(normalizeDiary(stored()).eintraege)
    expect(body.merkmale[0]).toEqual({
      gruppe: 'Zutat',
      label: 'Zwiebel',
      n: 3,
      magenMit: 0,
      magenOhne: 0,
      darmMit: first.darmMit,
      darmOhne: 0.33,
      auffaellig: true,
    })
    expect(body.beginn).toContainEqual({ zeitraum: 'später', anzahl: 3 })
    expect((await api('GET', 'auswertung?von=2026-12-04')).body.bewertet).toBe(0)
  })
})

describe('a broken diary file', () => {
  it('answers 500, keeps the file, and logs no content', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    writeFileSync(file(), '{"eintraege": Geheim')
    const answer = await api('POST', 'mahlzeiten', { datum: '2026-12-01', mahlzeit: 'Mittag', essen: 'Reis' })
    expect(answer.status).toBe(500)
    expect(answer.body).toEqual({ error: 'Das Tagebuch konnte die Anfrage nicht ausführen.' })
    expect(readFileSync(file(), 'utf8')).toBe('{"eintraege": Geheim')
    expect(log.mock.calls.flat().join('\n')).toMatch(/^Tagebuch: SyntaxError/)
    expect(log.mock.calls.flat().join('\n')).not.toContain('Geheim')
  })
})
