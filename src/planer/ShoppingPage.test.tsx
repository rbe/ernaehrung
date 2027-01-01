// @vitest-environment happy-dom
// id: ADR-2026-12-25-qth
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { failure, fakeServer } from './fakeServer.test.helper'
import { ShoppingPage } from './ShoppingPage'
import { ANNA, HOME } from './testData.test.helper'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 25, 12))
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const ITEM = { quantity: '1', unit: 'l', flatId: 'f1', neededByDate: '2026-12-25', acquisitionType: 'buyFresh' }

describe('shopping list', () => {
  it('groups by flat and way, shows German dates, and counts items of nobody', async () => {
    const calls = fakeServer({
      'GET /api/planer/shopping': {
        weekStart: '2026-12-21',
        weekEnd: '2026-12-27',
        items: [
          { ...ITEM, ingredient: 'Milch', assignedTo: 'p1' },
          { ...ITEM, ingredient: 'Salz' },
        ],
      },
      'GET /api/planer/flats': [HOME],
      'GET /api/planer/persons': [ANNA],
    })
    const user = userEvent.setup()
    render(<ShoppingPage apiBase="" />)

    expect(await screen.findByRole('heading', { name: 'Wohnung A' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Frisch einkaufen' })).toBeTruthy()
    expect(screen.getByText('bis 25.12.2026 · Niemand zugewiesen')).toBeTruthy()
    expect(screen.getByText(/1 Eintrag konnte keiner Person zugewiesen werden/)).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Nächste Woche' }))
    // The answer of this stub does not depend on the date, so only the request shows the new week.
    expect(calls.some((call) => call.url === '/api/planer/shopping?date=2026-12-28')).toBe(true)
  })

  it('loads again when the person comes back to the page', async () => {
    let items = [{ ...ITEM, ingredient: 'Milch' }]
    fakeServer({
      'GET /api/planer/shopping': () => ({ weekStart: '2026-12-21', weekEnd: '2026-12-27', items }),
      'GET /api/planer/flats': [HOME],
      'GET /api/planer/persons': [],
    })
    render(<ShoppingPage apiBase="" />)
    await screen.findByText('Milch')
    items = []
    document.dispatchEvent(new Event('visibilitychange'))

    await waitFor(() => expect(screen.queryByText('Milch')).toBeNull())
  })

  it('names each flat to bring an ingredient from', async () => {
    const carried = { ...ITEM, acquisitionType: 'carryFromFlatB' }
    fakeServer({
      'GET /api/planer/shopping': {
        weekStart: '2026-12-21',
        weekEnd: '2026-12-27',
        items: [
          { ...carried, ingredient: 'Milch', sourceFlatId: 'f2' },
          { ...carried, ingredient: 'Salz', sourceFlatId: 'f3' },
        ],
      },
      'GET /api/planer/flats': [HOME, { ...HOME, id: 'f2', name: 'Süd' }, { ...HOME, id: 'f3', name: 'West' }],
      'GET /api/planer/persons': [],
    })
    render(<ShoppingPage apiBase="" />)

    const south = await screen.findByRole('heading', { name: 'Mitbringen aus Süd' })
    expect(south.parentElement?.textContent).toContain('Milch')
    expect(south.parentElement?.textContent).not.toContain('Salz')
    expect(screen.getByRole('heading', { name: 'Mitbringen aus West' })).toBeTruthy()
  })

  it('shows the error of the server', async () => {
    fakeServer({
      'GET /api/planer/shopping': failure(500, 'Datei mealplan_2026-12.json ist kaputt.'),
      'GET /api/planer/flats': [],
      'GET /api/planer/persons': [],
    })
    render(<ShoppingPage apiBase="" />)

    expect((await screen.findByRole('alert')).textContent).toContain('mealplan_2026-12.json')
  })
})

describe('change of the week', () => {
  it('does not show the items of one week under another when the load fails', async () => {
    fakeServer({
      'GET /api/planer/shopping?date=2026-12-21': {
        weekStart: '2026-12-21',
        weekEnd: '2026-12-27',
        items: [{ ...ITEM, ingredient: 'Milch' }],
      },
      'GET /api/planer/shopping': failure(500, 'Datei mealplan_2026-12.json ist kaputt.'),
      'GET /api/planer/flats': [HOME],
      'GET /api/planer/persons': [],
    })
    const user = userEvent.setup()
    render(<ShoppingPage apiBase="" />)

    await screen.findByText('Milch')
    await user.click(screen.getByRole('button', { name: 'Nächste Woche' }))

    await screen.findByRole('alert')
    expect(screen.queryByText('Milch')).toBeNull()
  })
})

describe('a week without shopping', () => {
  it('says which meals count and links to the week', async () => {
    fakeServer({
      'GET /api/planer/shopping': { weekStart: '2026-12-21', weekEnd: '2026-12-27', items: [] },
      'GET /api/planer/flats': [HOME],
      'GET /api/planer/persons': [],
    })
    render(<ShoppingPage apiBase="" />)

    expect(
      await screen.findByText(
        'Keine Einkäufe in dieser Woche. Es zählen nur Zutaten von geplanten Mahlzeiten an Tagen, an denen jemand in der Wohnung ist.',
      ),
    ).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Zum Wochenplan' }).getAttribute('href')).toBe('woche')
    expect(screen.getByRole('link', { name: 'Was schon da ist, im Kühlschrank eintragen' }).getAttribute('href')).toBe(
      'kuehlschrank',
    )
  })
})
