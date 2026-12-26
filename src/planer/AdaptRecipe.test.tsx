// @vitest-environment happy-dom
// id: ADR-2026-12-25-qth
import type { AiQuestion } from '@rbe/orgme-contract'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Recipe } from '../../shared/types'
import { fakeServer } from './fakeServer.test.helper'
import { RecipePage } from './RecipePage'
import { ANNA, HOME, PROFILE, RECIPE } from './testData.test.helper'

beforeEach(() => {
  window.history.replaceState(null, '', '/rezept?id=r1')
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const CONFLICT: Recipe = { ...RECIPE, incompatibleProfileIds: ['prof1'] }

const server = (recipe: Recipe) =>
  fakeServer({
    'GET /api/planer/recipes': [recipe],
    'GET /api/planer/persons': [ANNA],
    'GET /api/planer/flats': [HOME],
    'GET /api/planer/profiles': [
      { ...PROFILE, assignedTo: ['p1'] },
      { ...PROFILE, id: 'prof2', excludedIngredients: ['Nüsse'] },
    ],
  })

const REPLY = '[{"name":"Tofu","quantity":"200","unit":"g"}]'
const adapt = () => screen.getByRole('button', { name: 'Für Profile anpassen' })

describe('adapting a recipe', () => {
  it('opens the editor with the proposed ingredients and stores nothing', async () => {
    const calls = server(CONFLICT)
    const askAi = vi.fn<(question: AiQuestion) => Promise<string>>(async () => REPLY)
    const user = userEvent.setup()
    render(<RecipePage apiBase="" askAi={askAi} />)

    await screen.findByRole('button', { name: 'Für Profile anpassen' })
    expect(askAi).not.toHaveBeenCalled()
    await user.click(adapt())

    expect(await screen.findByDisplayValue('Tofu')).toBeTruthy()
    expect(screen.getByText('Vorschlag der KI – noch nicht gespeichert.')).toBeTruthy()
    expect(document.activeElement).toBe(screen.getByLabelText('Titel'))
    const { prompt } = askAi.mock.calls[0][0]
    expect(prompt).toContain('Excluded ingredients to avoid: Fleisch')
    expect(prompt).toContain('Paprika')
    expect(prompt).not.toContain('Nüsse')
    expect(prompt).not.toContain('Anna')
    expect(calls.every((call) => call.method === 'GET')).toBe(true)
  })

  it('shows an unusable reply beside the button', async () => {
    server(CONFLICT)
    const user = userEvent.setup()
    render(<RecipePage apiBase="" askAi={async () => 'nichts'} />)

    await user.click(await screen.findByRole('button', { name: 'Für Profile anpassen' }))

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Die KI-Antwort war nicht verwertbar. Bitte erneut versuchen.',
    )
    expect(screen.queryByRole('heading', { name: 'Rezept bearbeiten' })).toBeNull()
  })

  it('can be aborted', async () => {
    server(CONFLICT)
    let signal: AbortSignal | undefined
    const askAi = (question: AiQuestion) => {
      signal = question.signal
      return new Promise<string>((_resolve, reject) =>
        question.signal!.addEventListener('abort', () => reject(new Error('abgebrochen'))),
      )
    }
    const user = userEvent.setup()
    render(<RecipePage apiBase="" askAi={askAi} />)

    await user.click(await screen.findByRole('button', { name: 'Für Profile anpassen' }))
    await user.click(await screen.findByRole('button', { name: 'Abbrechen' }))

    expect(signal?.aborted).toBe(true)
    expect(screen.queryByRole('alert')).toBeNull()
    expect(adapt()).toBeTruthy()
  })

  it.each([
    ['there is no AI', CONFLICT, undefined],
    ['the recipe fits each profile', RECIPE, async () => REPLY],
  ])('has no button when %s', async (_case, recipe, askAi) => {
    server(recipe)
    render(<RecipePage apiBase="" askAi={askAi} />)

    await screen.findByRole('button', { name: 'Bearbeiten' })
    expect(screen.queryByRole('button', { name: 'Für Profile anpassen' })).toBeNull()
  })
})
