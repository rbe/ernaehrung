// @vitest-environment happy-dom
// id: ADR-2026-12-25-qth
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { failure, fakeServer } from './fakeServer.test.helper'
import { RecipesPage } from './RecipesPage'
import { RECIPE } from './testData.test.helper'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('recipe list', () => {
  it('filters and links to the recipe', async () => {
    fakeServer({ 'GET /api/planer/recipes': [RECIPE, { ...RECIPE, id: 'r2', title: 'Suppe', prepTimeMins: 60 }] })
    const user = userEvent.setup()
    render(<RecipesPage apiBase="" />)

    expect((await screen.findByRole('link', { name: 'Reispfanne' })).getAttribute('href')).toBe('rezept?id=r1')
    await user.type(screen.getByLabelText('Max. Vorbereitungszeit (Min.)'), '30')

    expect(screen.queryByRole('link', { name: 'Suppe' })).toBeNull()
  })

  it('creates a recipe by hand and shows a failed write in the dialog', async () => {
    let fail = true
    const calls = fakeServer({
      'GET /api/planer/recipes': [],
      'POST /api/planer/recipes': () => (fail ? failure(400, 'Das Feld sourceUrl ist ungültig.')() : RECIPE),
    })
    const user = userEvent.setup()
    render(<RecipesPage apiBase="" />)

    await user.click(await screen.findByRole('button', { name: 'Neues Rezept' }))
    await user.type(screen.getByLabelText('Titel'), 'Brot')
    await user.type(screen.getByLabelText('Zutat'), 'Mehl')
    await user.click(screen.getByRole('button', { name: 'Speichern' }))
    expect((await screen.findByRole('alert')).textContent).toBe('Das Feld sourceUrl ist ungültig.')

    fail = false
    await user.click(screen.getByRole('button', { name: 'Speichern' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(calls.filter((call) => call.method === 'POST')[1].body).toEqual({
      title: 'Brot',
      ingredients: [{ name: 'Mehl', quantity: '', unit: '' }],
    })
  })
})

describe('recipe filters and badges', () => {
  it('explains an invalid preparation time and filters nothing by it', async () => {
    fakeServer({ 'GET /api/planer/recipes': [{ ...RECIPE, prepTimeMins: 2000 }] })
    const user = userEvent.setup()
    render(<RecipesPage apiBase="" />)

    await screen.findByRole('link', { name: 'Reispfanne' })
    const maxPrep = screen.getByLabelText('Max. Vorbereitungszeit (Min.)')
    expect(screen.queryByText('Bitte eine ganze Zahl von 0 bis 1440 eingeben.')).toBeNull()
    await user.type(maxPrep, '1500')

    expect(screen.getByText('Bitte eine ganze Zahl von 0 bis 1440 eingeben.')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Reispfanne' })).toBeTruthy()
  })

  it('names a conflict', async () => {
    fakeServer({ 'GET /api/planer/recipes': [{ ...RECIPE, incompatibleProfileIds: ['prof1'] }] })
    render(<RecipesPage apiBase="" />)

    await screen.findByRole('link', { name: 'Reispfanne' })
    expect(screen.getByRole('listitem').textContent).toContain('Konflikt')
  })

  it('passes the day of the query on to the recipe', async () => {
    window.history.replaceState(null, '', '/rezepte?date=2026-12-25&flatId=f1&mealType=lunch')
    fakeServer({ 'GET /api/planer/recipes': [RECIPE] })
    render(<RecipesPage apiBase="" />)

    const link = await screen.findByRole('link', { name: 'Reispfanne' })
    expect(link.getAttribute('href')).toBe('rezept?id=r1&date=2026-12-25&flatId=f1&mealType=lunch')
    window.history.replaceState(null, '', '/')
  })
})
