// @vitest-environment happy-dom
// id: ADR-2026-12-25-qth
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ALL_CATEGORIES } from '../../shared/ingredients.mjs'
import { LanguageProvider, type Language } from '../language'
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
    'GET /api/planer/words': { own: [], unknown: [] },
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
    await user.click(screen.getByRole('button', { name: 'Anlegen' }))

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
    await user.click(screen.getByRole('button', { name: 'Fertig' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(document.activeElement).toBe(edit)
    expect(calls.find((call) => call.method === 'PUT')?.body).toMatchObject({
      excludedIngredients: ['Fleisch', 'Fisch und Meeresfrüchte'],
    })
  })
})

describe('food groups of a profile', () => {
  const open = async (profile = PROFILE) => {
    const calls = fakeServer({
      'GET /api/planer/profiles': [profile],
      'GET /api/planer/persons': [ANNA],
      'GET /api/planer/words': { own: [], unknown: [] },
      'PUT /api/planer/profiles/prof1': profile,
    })
    const user = userEvent.setup()
    render(<ProfilesPage apiBase="" />)
    await user.click(await screen.findByRole('button', { name: 'Vegetarisch bearbeiten' }))
    const save = screen.getByRole<HTMLButtonElement>('button', { name: 'Fertig' })
    return { calls, user, save }
  }
  const group = (name: string) => screen.getByRole<HTMLInputElement>('checkbox', { name })

  it('shows what the profile does not allow, and stores the rest as allowed', async () => {
    const allowedCategories = ALL_CATEGORIES.filter((category) => category !== 'seafood')
    const { calls, user, save } = await open({ ...PROFILE, allowedCategories })
    expect(screen.getByText('Meeresfrüchte', { selector: '.ui-badge, span' })).toBeTruthy()
    expect(group('Meeresfrüchte').checked).toBe(true)
    expect(group('Fisch').checked).toBe(false)
    await user.click(group('Fisch'))
    await user.click(save)

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(calls.find((call) => call.method === 'PUT')?.body).toMatchObject({
      allowedCategories: allowedCategories.filter((category) => category !== 'fish'),
    })
  })

  it('refuses a profile that excludes each group, and says why', async () => {
    const { calls, user, save } = await open({ ...PROFILE, allowedCategories: ['oils'] })
    await user.click(group('Öle'))
    expect(screen.getByRole('alert').textContent).toBe('Mindestens eine Gruppe muss erlaubt bleiben.')
    expect(screen.getByRole('status').textContent).toBe('Noch nicht gespeichert: Ein Feld fehlt oder passt nicht.')
    await user.click(save)
    await user.click(screen.getByRole('button', { name: 'Ohne Speichern schließen' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(calls.some((call) => call.method === 'PUT')).toBe(false)
  })
})

const inLanguage = (language: Language) => (
  <LanguageProvider value={language}>
    <ProfilesPage apiBase="" />
  </LanguageProvider>
)

describe('profiles page in English', () => {
  it('keeps the typed fields over a language change and sends the body as typed', async () => {
    const calls = server()
    const user = userEvent.setup()
    const { rerender } = render(inLanguage('de'))

    await screen.findByText('Vegetarisch')
    await user.click(screen.getByRole('button', { name: 'Neues Profil' }))
    await user.type(screen.getByLabelText('Name'), 'Familie')
    const before = calls.length
    rerender(inLanguage('en'))

    expect(calls).toHaveLength(before)
    expect(screen.getByLabelText<HTMLInputElement>('Name').value).toBe('Familie')
    await user.type(screen.getByLabelText('Excluded ingredients (separated by commas)'), 'Lachs')
    await user.click(screen.getByRole('button', { name: 'Create' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(calls.find((call) => call.method === 'POST')?.body).toMatchObject({
      name: 'Familie',
      excludedIngredients: ['Lachs'],
    })
  })
})
