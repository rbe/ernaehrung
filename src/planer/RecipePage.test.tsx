// @vitest-environment happy-dom
// id: ADR-2026-12-25-qth
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Recipe } from '../../shared/types'
import { fakeServer, held, type Call } from './fakeServer.test.helper'
import { RecipePage } from './RecipePage'
import { ANNA, BEN, DAY, HOME, RECIPE } from './testData.test.helper'

beforeEach(() => {
  window.history.replaceState(null, '', '/rezept?id=r1')
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function server(stored: Recipe) {
  return fakeServer({
    'GET /api/planer/recipes': () => [stored],
    'GET /api/planer/persons': [ANNA, BEN],
    'GET /api/planer/flats': [HOME],
    'PUT /api/planer/recipes/r1': () => stored,
    'PUT /api/planer/recipes/r1/votes/p1': () => {
      stored.likes = ['p1']
      return stored
    },
    'DELETE /api/planer/recipes/r1': null,
  })
}

const lastPut = (calls: Call[]) =>
  calls.filter((call) => call.method === 'PUT' && call.url.endsWith('/r1')).at(-1)?.body

describe('recipe editor', () => {
  it('keeps the focus while typing in an ingredient name, and adds and removes rows', async () => {
    const calls = server(structuredClone(RECIPE))
    const user = userEvent.setup()
    render(<RecipePage apiBase="" />)

    await user.click(await screen.findByRole('button', { name: 'Bearbeiten' }))
    const name = screen.getByDisplayValue('Reis')
    await user.clear(name)
    await user.type(name, 'Basmatireis')
    expect(document.activeElement).toBe(screen.getByDisplayValue('Basmatireis'))
    await user.click(screen.getByRole('button', { name: 'Zutat 2 entfernen' }))
    await user.click(screen.getByRole('button', { name: 'Zutat hinzufügen' }))
    await user.type(screen.getAllByLabelText('Zutat')[1], 'Salz')
    await user.click(screen.getByRole('button', { name: 'Fertig' }))

    await screen.findByRole('button', { name: 'Bearbeiten' })
    expect(lastPut(calls)).toMatchObject({
      ingredients: [
        { name: 'Basmatireis', quantity: '200', unit: 'g' },
        { name: 'Salz', quantity: '', unit: '' },
      ],
    })
  })

  it('keeps an unsaved edit when a vote reloads the recipe', async () => {
    const calls = server(structuredClone(RECIPE))
    const user = userEvent.setup()
    render(<RecipePage apiBase="" />)

    await user.click(await screen.findByRole('button', { name: 'Bearbeiten' }))
    const quantity = screen.getByDisplayValue('200')
    await user.clear(quantity)
    await user.type(quantity, '300')
    await user.click(screen.getByRole('button', { name: 'Anna: Gefällt mir' }))
    await screen.findByRole('button', { name: 'Anna: Gefällt mir (ausgewählt)' })

    expect(screen.getByDisplayValue('300')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Fertig' }))
    await screen.findByRole('button', { name: 'Bearbeiten' })
    expect(lastPut(calls)).toMatchObject({ ingredients: [{ quantity: '300' }, { name: 'Paprika' }] })
  })

  it('leaves for the list after a confirmed delete', async () => {
    const calls = server(structuredClone(RECIPE))
    vi.stubGlobal(
      'confirm',
      vi.fn(() => true),
    )
    const assign = vi.spyOn(window.location, 'assign').mockImplementation(() => {})
    const user = userEvent.setup()
    render(<RecipePage apiBase="" />)

    await user.click(await screen.findByRole('button', { name: 'Löschen' }))

    await waitFor(() => expect(assign).toHaveBeenCalledWith('rezepte'))
    expect(calls.some((call) => call.method === 'DELETE')).toBe(true)
  })
})

describe('recipe votes', () => {
  it('names person and action, says the state without colour, and takes a vote back', async () => {
    const calls = server({ ...RECIPE, likes: ['p1'], skips: ['p2'] })
    const user = userEvent.setup()
    render(<RecipePage apiBase="" />)

    const annaLike = await screen.findByRole('button', { name: 'Anna: Gefällt mir (ausgewählt)' })
    const annaSkip = screen.getByRole('button', { name: 'Anna: Ablehnen' })
    const benSkip = screen.getByRole('button', { name: 'Ben: Ablehnen (ausgewählt)' })
    expect(annaLike.getAttribute('aria-pressed')).toBe('true')
    expect(annaSkip.getAttribute('aria-pressed')).toBe('false')
    expect(benSkip.getAttribute('aria-pressed')).toBe('true')
    expect(annaLike.textContent).toContain('✓')
    expect(annaSkip.textContent).not.toContain('✓')

    await user.click(annaLike)
    expect(calls.find((call) => call.method === 'PUT')?.body).toEqual({ vote: null })
  })
})

describe('planning a recipe', () => {
  const planner = () =>
    fakeServer({
      'GET /api/planer/recipes': [RECIPE],
      'GET /api/planer/persons': [ANNA],
      'GET /api/planer/flats': [HOME],
      'GET /api/planer/day': DAY,
      'POST /api/planer/mealplans/2026-12-25/f1/meals': { meals: [] },
    })
  const plan = () => screen.getByRole('button', { name: 'In Plan eintragen' })

  it('sends the meal of the form', async () => {
    const calls = planner()
    const user = userEvent.setup()
    render(<RecipePage apiBase="" />)

    await user.type(await screen.findByLabelText('Datum'), '2026-12-25')
    await user.selectOptions(screen.getByLabelText('Wohnung'), 'f1')
    await user.click(plan())

    await screen.findByText('Eingetragen.')
    expect(calls.find((call) => call.method === 'POST')).toMatchObject({
      url: '/api/planer/mealplans/2026-12-25/f1/meals',
      body: { recipeId: 'r1', type: 'dinner' },
    })
  })

  it('fills the form from the query and keeps the day in the way back', async () => {
    window.history.replaceState(null, '', '/rezept?id=r1&date=2026-12-25&flatId=f1&mealType=lunch')
    planner()
    render(<RecipePage apiBase="" />)

    expect((await screen.findByLabelText<HTMLInputElement>('Datum')).value).toBe('2026-12-25')
    expect(screen.getByLabelText<HTMLSelectElement>('Wohnung').value).toBe('f1')
    expect(screen.getByLabelText<HTMLSelectElement>('Mahlzeit').value).toBe('lunch')
    expect(screen.getByRole('link', { name: 'Rezepte' }).getAttribute('href')).toBe(
      'rezepte?date=2026-12-25&flatId=f1&mealType=lunch',
    )
  })

  it('ignores a date, a flat, and a meal type that do not exist', async () => {
    window.history.replaceState(null, '', '/rezept?id=r1&date=2026-02-30&flatId=nope&mealType=brunch')
    planner()
    render(<RecipePage apiBase="" />)

    expect((await screen.findByLabelText<HTMLInputElement>('Datum')).value).toBe('')
    expect(screen.getByLabelText<HTMLSelectElement>('Wohnung').value).toBe('')
    expect(screen.getByLabelText<HTMLSelectElement>('Mahlzeit').value).toBe('dinner')
  })
})

describe('source and focus of a recipe', () => {
  it('never links a source address that is a script', async () => {
    server({ ...RECIPE, sourceUrl: 'javascript:alert(1)' })
    render(<RecipePage apiBase="" />)

    expect(await screen.findByText('Quelle: javascript:alert(1)')).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'Zur Quelle' })).toBeNull()
    expect(document.querySelector('a[href^="javascript"]')).toBeNull()
  })

  it('keeps the focus on a vote while it is written', async () => {
    const write = held()
    const calls = fakeServer({
      'GET /api/planer/recipes': [RECIPE],
      'GET /api/planer/persons': [ANNA],
      'GET /api/planer/flats': [HOME],
      'PUT /api/planer/recipes/r1/votes/p1': write.answer,
    })
    const user = userEvent.setup()
    render(<RecipePage apiBase="" />)

    const like = await screen.findByRole('button', { name: 'Anna: Gefällt mir' })
    await user.click(like)
    expect(document.activeElement).toBe(like)
    expect(like.hasAttribute('disabled')).toBe(false)
    expect(like.getAttribute('aria-disabled')).toBe('true')
    await user.click(like)

    expect(calls.filter((call) => call.method === 'PUT')).toHaveLength(1)
    write.resolve(RECIPE)
  })
})
