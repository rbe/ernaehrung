// @vitest-environment happy-dom
// id: ADR-2026-12-25-qth, ADR-2027-01-01-x5z
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Meal, Presence } from '../../shared/types'
import { DayPage } from './DayPage'
import { failure, fakeServer, type Answer, type Call } from './fakeServer.test.helper'
import { ANNA, BEN, DAY, HOME } from './testData.test.helper'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 25, 12))
  window.history.replaceState(null, '', '/tag?date=2026-12-25&flatId=f1')
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const AWAY = { ...HOME, id: 'f2', name: 'Wohnung B', isPrimary: false }
const AT_HOME: Presence = { personId: 'p1', date: '2026-12-25', flatId: 'f1' }
const APPLE: Meal = { id: 'm1', type: 'snack', name: 'Apfel', ingredients: [] }
const PLAN = 'PUT /api/planer/mealplans/2026-12-25/f1'

const mealsOf = (call: Call) => (call.body as { meals: Meal[] }).meals
const writes = (calls: Call[]) => calls.filter((call) => call.method === 'PUT')

/** A server that keeps the meals of the day, as the real one does. */
function server({ meals = [] as Meal[], cells = [AT_HOME], ...answers }: Record<string, Answer> = {}) {
  const kept = { meals: meals as Meal[] }
  const calls = fakeServer({
    'GET /api/planer/flats': [HOME, AWAY],
    'GET /api/planer/persons': [ANNA, BEN],
    'GET /api/planer/week': { weekStart: '2026-12-21', weekEnd: '2026-12-27', cells, trips: [] },
    'GET /api/planer/shopping': { weekStart: '2026-12-21', weekEnd: '2026-12-27', items: [] },
    'GET /api/planer/day': () => ({ ...DAY, meals: kept.meals }),
    [PLAN]: (call: Call) => {
      kept.meals = mealsOf(call)
      return { date: '2026-12-25', flatId: 'f1', meals: kept.meals }
    },
    ...answers,
  })
  return { calls, kept }
}

describe('the meals of a day', () => {
  it('are stored without a button, and without blank meals', async () => {
    const { calls } = server()
    const user = userEvent.setup()
    render(<DayPage apiBase="" />)

    await user.click(await screen.findByRole('button', { name: 'Frühstück hinzufügen' }))
    await user.click(screen.getByRole('button', { name: 'Abendessen hinzufügen' }))
    await user.click(screen.getAllByRole('button', { name: 'Zutat hinzufügen' })[1])
    expect(screen.queryByRole('button', { name: /speichern/i })).toBeNull()
    await user.type(screen.getByLabelText('Zutat'), 'Butter')

    expect(await screen.findByText('Gespeichert.')).toBeTruthy()
    expect(mealsOf(writes(calls)[0])).toMatchObject([
      { type: 'dinner', plannedBy: 'p1', ingredients: [{ name: 'Butter' }] },
    ])
    // The blank breakfast is still there to type in.
    expect(screen.getAllByLabelText('Gerichtname')).toHaveLength(2)
  })

  it('stay on the screen when the write fails, and a button tries again', async () => {
    let fails = true
    const { calls } = server({
      [PLAN]: (call: Call) => (fails ? failure(500, 'Datei ist kaputt.')() : { meals: mealsOf(call) }),
    })
    const user = userEvent.setup()
    render(<DayPage apiBase="" />)

    await user.click(await screen.findByRole('button', { name: 'Snack hinzufügen' }))
    await user.type(screen.getByLabelText('Gerichtname'), 'Apfel')
    expect((await screen.findByRole('alert')).textContent).toBe('Datei ist kaputt.')
    expect(screen.getByDisplayValue('Apfel')).toBeTruthy()
    fails = false
    await user.click(screen.getByRole('button', { name: 'Noch einmal speichern' }))

    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull())
    expect(mealsOf(writes(calls).at(-1)!)).toMatchObject([{ name: 'Apfel' }])
  })

  it('keep a recipe that another page planned meanwhile', async () => {
    const { calls, kept } = server({ meals: [APPLE] })
    const user = userEvent.setup()
    render(<DayPage apiBase="" />)

    const apple = await screen.findByDisplayValue('Apfel')
    const soup: Meal = { id: 'm2', type: 'dinner', name: 'Suppe', ingredients: [] }
    kept.meals = [APPLE, soup]
    await user.type(apple, 'kuchen')

    expect(await screen.findByDisplayValue('Suppe')).toBeTruthy()
    expect(mealsOf(writes(calls)[0])).toEqual([{ ...APPLE, name: 'Apfelkuchen' }, soup])
  })

  it('send the last change when the window goes', async () => {
    const { calls } = server({ meals: [APPLE] })
    const user = userEvent.setup()
    render(<DayPage apiBase="" />)

    await user.type(await screen.findByDisplayValue('Apfel'), 's')
    expect(writes(calls)).toEqual([])
    window.dispatchEvent(new Event('pagehide'))

    expect(mealsOf(writes(calls)[0])).toMatchObject([{ name: 'Apfels' }])
  })

  it('can be removed on a day without a kitchen', async () => {
    const { calls } = server({
      'GET /api/planer/day': {
        ...DAY,
        mergedProfile: { ...DAY.mergedProfile, kitchenCapability: 'none' },
        meals: [APPLE],
      },
    })
    const user = userEvent.setup()
    render(<DayPage apiBase="" />)

    expect(await screen.findByRole('heading', { name: 'Keine Küche verfügbar' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Gericht entfernen' }))

    await waitFor(() => expect(writes(calls)[0]?.body).toEqual({ meals: [] }))
  })
})

describe('the marks of an ingredient', () => {
  const row = { ingredient: 'Eier', unit: 'Stück', flatId: 'f1', neededByDate: '2026-12-25' }
  const eggs: Meal = { ...APPLE, ingredients: [{ name: 'Ei', quantity: '6', unit: 'Stück' }] }
  const withItems = (items: object[]) =>
    server({
      'GET /api/planer/day': { ...DAY, fridgeIngredients: ['ei'], meals: [eggs] },
      'GET /api/planer/shopping': { weekStart: '2026-12-21', weekEnd: '2026-12-27', items },
    })

  it('say that the fridge has enough when the shopping list does not name it', async () => {
    withItems([
      { ...row, quantity: '6', acquisitionType: 'buyFresh', neededByDate: '2026-12-26' },
      { ...row, quantity: '6', acquisitionType: 'buyFresh', flatId: 'f2' },
    ])
    render(<DayPage apiBase="" />)
    expect(await screen.findByText('Im Kühlschrank')).toBeTruthy()
  })

  it('say what is missing when the shopping list still names it', async () => {
    withItems([
      { ...row, quantity: '3', acquisitionType: 'buyFresh' },
      { ...row, quantity: '1', acquisitionType: 'carryFromFlatB', sourceFlatId: 'f2' },
    ])
    render(<DayPage apiBase="" />)
    expect(await screen.findByText('Im Kühlschrank zu wenig, es fehlt: 3 Stück')).toBeTruthy()
    expect(screen.getByText('Aus Wohnung B mitbringen: 1 Stück')).toBeTruthy()
    expect(screen.queryByText('Im Kühlschrank')).toBeNull()
  })

  it('name an excluded ingredient while it is typed', async () => {
    server()
    const user = userEvent.setup()
    render(<DayPage apiBase="" />)
    await user.click(await screen.findByRole('button', { name: 'Snack hinzufügen' }))
    await user.click(screen.getByRole('button', { name: 'Zutat hinzufügen' }))
    await user.type(screen.getByLabelText('Zutat'), 'Hackfleisch')
    expect(screen.getByText('Ausgeschlossen')).toBeTruthy()
  })
})

describe('opening a day', () => {
  const dayOf = (calls: Call[]) => calls.filter((call) => call.url.startsWith('/api/planer/day')).at(-1)?.url

  it('shows today at the flat where somebody is, when the address names no day', async () => {
    window.history.replaceState(null, '', '/tag')
    const { calls } = server({ cells: [{ ...AT_HOME, flatId: 'f2' }] })
    render(<DayPage apiBase="" />)

    await screen.findByRole('group', { name: 'Wer ist da?' })
    expect(dayOf(calls)).toBe('/api/planer/day?date=2026-12-25&flatId=f2')
  })

  it('shows the primary flat when nobody is anywhere', async () => {
    window.history.replaceState(null, '', '/tag')
    const { calls } = server({ cells: [], 'GET /api/planer/flats': [AWAY, HOME] })
    render(<DayPage apiBase="" />)

    await screen.findByRole('group', { name: 'Wer ist da?' })
    expect(dayOf(calls)).toBe('/api/planer/day?date=2026-12-25&flatId=f1')
  })

  it('goes to the next day and to another flat, and the address follows', async () => {
    const { calls } = server()
    const user = userEvent.setup()
    render(<DayPage apiBase="" />)

    await user.selectOptions(await screen.findByLabelText('Wohnung'), 'f2')
    expect(window.location.search).toBe('?date=2026-12-25&flatId=f2')
    await user.click(screen.getByRole('button', { name: 'Nächster Tag' }))
    expect(window.location.search).toBe('?date=2026-12-26')
    await screen.findByRole('group', { name: 'Wer ist da?' })
    expect(dayOf(calls)).toBe('/api/planer/day?date=2026-12-26&flatId=f1')
  })

  it('stores who is there, and names who is at another flat', async () => {
    let present: string[] = []
    const { calls } = server({
      cells: [{ personId: 'p2', date: '2026-12-25', flatId: 'f2' }],
      'GET /api/planer/day': () => ({ ...DAY, presentPersonIds: present }),
      'PUT /api/planer/presence/2026-12-25/p1': () => {
        present = ['p1']
        return {}
      },
    })
    const user = userEvent.setup()
    render(<DayPage apiBase="" />)

    expect(await screen.findByText(/Noch niemand da/)).toBeTruthy()
    expect(screen.getByRole('checkbox', { name: 'Ben (an diesem Tag in Wohnung B)' })).toBeTruthy()
    await user.click(screen.getByRole('checkbox', { name: 'Anna' }))

    expect(await screen.findByRole('button', { name: 'Frühstück hinzufügen' })).toBeTruthy()
    expect(writes(calls)[0].body).toEqual({ flatId: 'f1' })
  })

  it('keeps the flat when its last person leaves', async () => {
    window.history.replaceState(null, '', '/tag')
    let cells: Presence[] = [
      { ...AT_HOME, flatId: 'f2' },
      { personId: 'p2', date: '2026-12-25', flatId: 'f1' },
    ]
    const { calls } = server({
      'GET /api/planer/flats': [AWAY, HOME],
      'GET /api/planer/week': () => ({ weekStart: '2026-12-21', weekEnd: '2026-12-27', cells, trips: [] }),
      'GET /api/planer/day': () => ({ ...DAY, flatId: 'f2', flatName: 'Wohnung B' }),
      'DELETE /api/planer/presence/2026-12-25/p1': () => {
        cells = cells.slice(1)
        return {}
      },
    })
    const user = userEvent.setup()
    render(<DayPage apiBase="" />)

    await user.click(await screen.findByRole('checkbox', { name: 'Anna', checked: true }))
    await waitFor(() => expect(calls.filter((call) => call.url.startsWith('/api/planer/day'))).toHaveLength(2))
    expect(dayOf(calls)).toBe('/api/planer/day?date=2026-12-25&flatId=f2')
  })

  it('offers another try when a presence is not stored', async () => {
    let fails = true
    const { calls } = server({
      'PUT /api/planer/presence/2026-12-25/p2': () => (fails ? failure(500, 'kaputt')() : {}),
      'DELETE /api/planer/presence/2026-12-25/p1': {},
    })
    const user = userEvent.setup()
    render(<DayPage apiBase="" />)
    await user.click(await screen.findByRole('checkbox', { name: 'Ben' }))
    expect((await screen.findByRole('alert')).textContent).toBe('kaputt')
    // Another choice that works does not hide it.
    await user.click(screen.getByRole('checkbox', { name: 'Anna' }))
    await waitFor(() => expect(calls.some((call) => call.method === 'DELETE')).toBe(true))
    expect(screen.getByRole('alert').textContent).toBe('kaputt')
    fails = false
    await user.click(screen.getByRole('button', { name: 'Noch einmal speichern' }))
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull())
    expect(writes(calls)).toHaveLength(2)
  })

  it('stays on the day while its meals are not stored', async () => {
    server({ meals: [APPLE], [PLAN]: failure(500, 'kaputt') })
    const user = userEvent.setup()
    render(<DayPage apiBase="" />)
    await user.type(await screen.findByDisplayValue('Apfel'), 'x')
    await user.click(screen.getByRole('button', { name: 'Nächster Tag' }))
    expect((await screen.findByRole('alert')).textContent).toBe('kaputt')
    expect(window.location.search).toBe('?date=2026-12-25&flatId=f1')
    // Without anybody the meals go too, so the last person stays.
    await user.click(screen.getByRole('checkbox', { name: 'Anna' }))
    expect(screen.getByDisplayValue('Apfelx')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Änderungen verwerfen' }))
    expect(screen.getByDisplayValue('Apfel')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Nächster Tag' }))
    await waitFor(() => expect(window.location.search).toBe('?date=2026-12-26'))
  })

  it('keeps the focus on the choice of the flat', async () => {
    server()
    const user = userEvent.setup()
    render(<DayPage apiBase="" />)
    await screen.findByRole('group', { name: 'Wer ist da?' })
    const flat = screen.getByLabelText('Wohnung')
    await user.selectOptions(flat, 'f2')
    await screen.findByRole('group', { name: 'Wer ist da?' })
    expect(document.activeElement).toBe(flat)
  })

  it('names the missing step without persons', async () => {
    server({ 'GET /api/planer/persons': [] })
    render(<DayPage apiBase="" />)
    expect((await screen.findByRole('link', { name: 'Personen anlegen' })).getAttribute('href')).toBe('personen')
  })

  it('says that a connection failed', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Promise.reject(new TypeError('failed'))),
    )
    render(<DayPage apiBase="" />)
    expect((await screen.findByRole('alert')).textContent).toContain('Der Server antwortet nicht.')
  })

  it('passes the day to the recipes and to the AI search', async () => {
    server()
    render(<DayPage apiBase="" />)

    const own = await screen.findByRole('link', { name: 'Rezept eintragen' })
    expect(own.getAttribute('href')).toBe('rezepte?date=2026-12-25&flatId=f1')
    const find = screen.getByRole('link', { name: 'Rezept finden' })
    expect(find.getAttribute('href')).toBe('vorschlaege?date=2026-12-25&flatId=f1')
    // The arrow is not part of the name of the link.
    expect(screen.getByRole('link', { name: 'Woche' }).getAttribute('href')).toBe('woche')
  })
})
