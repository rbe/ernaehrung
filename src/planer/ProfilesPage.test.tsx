// @vitest-environment happy-dom
// id: ADR-2026-12-25-qth
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fakeServer } from './fakeServer.test.helper'
import { ProfilesPage } from './ProfilesPage'
import { ANNA, PROFILE } from './testData.test.helper'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function server() {
  return fakeServer({
    'GET /api/planer/profiles': [PROFILE],
    'GET /api/planer/persons': [ANNA],
    'POST /api/planer/profiles': PROFILE,
    'PUT /api/planer/profiles/prof1': PROFILE,
  })
}

describe('profile list fields', () => {
  it('keeps typed commas and spaces, and saves the split list', async () => {
    const calls = server()
    const user = userEvent.setup()
    render(<ProfilesPage apiBase="" />)

    await screen.findByText('Vegetarisch')
    await user.click(screen.getByRole('button', { name: 'Neues Profil' }))
    await user.type(screen.getByLabelText('Name'), 'Familie')
    const excluded = screen.getByLabelText<HTMLInputElement>('Ausgeschlossene Zutaten (kommagetrennt)')
    await user.type(excluded, 'Rotes Fleisch, Lachs,')
    expect(excluded.value).toBe('Rotes Fleisch, Lachs,')
    const cuisines = screen.getByLabelText<HTMLInputElement>('Küchen (kommagetrennt)')
    await user.type(cuisines, 'Süd Indisch , Thai')
    expect(cuisines.value).toBe('Süd Indisch , Thai')
    await user.click(screen.getByRole('button', { name: 'Speichern' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(calls.find((call) => call.method === 'POST')?.body).toMatchObject({
      name: 'Familie',
      excludedIngredients: ['Rotes Fleisch', 'Lachs'],
      cuisinePreferences: ['Süd Indisch', 'Thai'],
      maxPrepTimeMins: null,
    })
  })

  it('edits a list without losing what was there, and returns the focus', async () => {
    const calls = server()
    const user = userEvent.setup()
    render(<ProfilesPage apiBase="" />)

    const edit = await screen.findByRole('button', { name: 'Vegetarisch bearbeiten' })
    await user.click(edit)
    const excluded = screen.getByLabelText<HTMLInputElement>('Ausgeschlossene Zutaten (kommagetrennt)')
    await user.type(excluded, ', Fisch und Meeresfrüchte')
    await user.click(screen.getByRole('button', { name: 'Speichern' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(document.activeElement).toBe(edit)
    expect(calls.find((call) => call.method === 'PUT')?.body).toMatchObject({
      excludedIngredients: ['Fleisch', 'Fisch und Meeresfrüchte'],
    })
  })
})
