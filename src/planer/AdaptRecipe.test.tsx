// @vitest-environment happy-dom
// id: ADR-2026-12-25-qth
// id: ADR-2026-12-28-qgc
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Recipe } from '../../shared/types'
import { fakeServer, type Answer } from './fakeServer.test.helper'
import { RecipePage } from './RecipePage'
import { ANNA, HOME, job, LOCAL_AI, noAi, RECIPE } from './testData.test.helper'

beforeEach(() => {
  window.history.replaceState(null, '', '/rezept?id=r1')
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const CONFLICT: Recipe = { ...RECIPE, incompatibleProfileIds: ['prof1'] }

const DONE = job('done', { result: { ingredients: [{ name: 'Tofu', quantity: '200', unit: 'g' }] } })

const server = (recipe: Recipe, more: Record<string, Answer> = {}) =>
  fakeServer({
    'GET /api/planer/recipes': [recipe],
    'GET /api/planer/persons': [ANNA],
    'GET /api/planer/flats': [HOME],
    'GET /api/planer/ai': LOCAL_AI,
    'POST /api/planer/recipe-adaptations': { id: 'j1' },
    'GET /jobs/j1': DONE,
    'DELETE /jobs/j1': null,
    ...more,
  })

const adapt = () => screen.getByRole('button', { name: 'Für Profile anpassen' })

describe('adapting a recipe', () => {
  it('opens the editor with the proposed ingredients and stores nothing', async () => {
    const calls = server(CONFLICT)
    const user = userEvent.setup()
    render(<RecipePage apiBase="" />)

    await screen.findByRole('button', { name: 'Für Profile anpassen' })
    expect(screen.getByText('Die Anfrage geht an Ollama (localhost:11434).')).toBeTruthy()
    expect(calls.every((call) => call.method === 'GET')).toBe(true)
    await user.click(adapt())

    expect(await screen.findByDisplayValue('Tofu')).toBeTruthy()
    expect(screen.getByText('Vorschlag der KI – noch nicht gespeichert.')).toBeTruthy()
    expect(document.activeElement).toBe(screen.getByLabelText('Titel'))
    expect(calls.filter((call) => call.method !== 'GET')).toEqual([
      { method: 'POST', url: '/api/planer/recipe-adaptations', body: { recipeId: 'r1', aiHost: 'localhost:11434' } },
    ])
  })

  it('shows a failure beside the button', async () => {
    server(CONFLICT, { 'GET /jobs/j1': job('failed', { error: 'Die KI-Antwort war nicht verwertbar.' }) })
    const user = userEvent.setup()
    render(<RecipePage apiBase="" />)

    await user.click(await screen.findByRole('button', { name: 'Für Profile anpassen' }))

    expect((await screen.findByRole('alert')).textContent).toBe('Die KI-Antwort war nicht verwertbar.')
    expect(screen.queryByRole('heading', { name: 'Rezept bearbeiten' })).toBeNull()
  })

  it('stores the suggestion only after the person accepts it', async () => {
    const calls = server(CONFLICT)
    const user = userEvent.setup()
    render(<RecipePage apiBase="" />)
    const writes = () => calls.filter((call) => call.method === 'PUT')

    await user.click(await screen.findByRole('button', { name: 'Für Profile anpassen' }))
    const title = await screen.findByLabelText('Titel')
    await user.type(title, '!')
    await user.tab()
    expect(writes()).toEqual([])
    await user.click(screen.getByRole('button', { name: 'Vorschlag übernehmen' }))
    await user.click(await screen.findByRole('button', { name: 'Fertig' }))

    await waitFor(() => expect(writes()).toHaveLength(1))
  })

  it('can be stopped', async () => {
    const calls = server(CONFLICT, { 'GET /jobs/j1': job('running') })
    const user = userEvent.setup()
    render(<RecipePage apiBase="" />)

    await user.click(await screen.findByRole('button', { name: 'Für Profile anpassen' }))
    await user.click(await screen.findByRole('button', { name: 'Abbrechen' }))

    await waitFor(() => expect(calls.some((call) => call.method === 'DELETE')).toBe(true))
    expect(screen.queryByRole('alert')).toBeNull()
    expect(adapt()).toBeTruthy()
  })

  it('has no button without an AI', async () => {
    const calls = server(CONFLICT, { 'GET /api/planer/ai': noAi('not-set-up') })
    render(<RecipePage apiBase="" />)

    await screen.findByRole('button', { name: 'Bearbeiten' })
    await waitFor(() => expect(calls.some((call) => call.url === '/api/planer/ai')).toBe(true))
    expect(screen.queryByRole('button', { name: 'Für Profile anpassen' })).toBeNull()
  })

  it('has no button and asks for no AI when the recipe fits each profile', async () => {
    const calls = server(RECIPE)
    render(<RecipePage apiBase="" />)

    await screen.findByRole('button', { name: 'Bearbeiten' })
    expect(screen.queryByRole('button', { name: 'Für Profile anpassen' })).toBeNull()
    expect(calls.some((call) => call.url === '/api/planer/ai')).toBe(false)
  })
})
