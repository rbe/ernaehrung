// @vitest-environment happy-dom
// id: ADR-2026-12-25-qth
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LanguageProvider, type Language } from '../language'
import { failure, fakeServer } from './fakeServer.test.helper'
import { FlatsPage } from './FlatsPage'
import { HOME } from './testData.test.helper'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('flats page', () => {
  it('changes a flat without sending its fridge', async () => {
    const calls = fakeServer({ 'GET /api/planer/flats': [HOME], 'PUT /api/planer/flats/f1': HOME })
    const user = userEvent.setup()
    render(<FlatsPage apiBase="" />)

    await user.click(await screen.findByRole('button', { name: 'Wohnung A bearbeiten' }))
    await user.type(screen.getByLabelText('Name'), ' Nord')
    await user.click(screen.getByRole('button', { name: 'Fertig' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(calls.find((call) => call.method === 'PUT')?.body).toEqual({
      name: 'Wohnung A Nord',
      type: 'home',
      isPrimary: true,
      address: '',
      notes: '',
    })
  })

  // id: ADR-0003
  it('offers the sign-in inside a dialog and keeps the input', async () => {
    document.head.innerHTML = '<meta name="login-service" content="https://localhost:8453">'
    const answers = { 'GET /api/planer/flats': [HOME], 'POST /api/planer/flats': failure(401, 'unauthorized') }
    fakeServer(answers)
    const user = userEvent.setup()
    render(<FlatsPage apiBase="" />)
    await user.click(await screen.findByRole('button', { name: 'Neue Wohnung' }))
    await user.type(screen.getByLabelText('Name'), 'Wohnung B')
    await user.click(screen.getByRole('button', { name: 'Anlegen' }))

    const link = await within(screen.getByRole('dialog')).findByRole('link', { name: 'In einem neuen Tab anmelden' })
    expect([link.getAttribute('href'), link.getAttribute('target')]).toEqual(['/login', '_blank'])

    const calls = fakeServer({ ...answers, 'POST /api/planer/flats': HOME })
    await user.click(screen.getByRole('button', { name: 'Anlegen' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(calls.find((call) => call.method === 'POST')?.body).toMatchObject({ name: 'Wohnung B' })
    document.head.innerHTML = ''
  })

  it('says what a delete takes with it', async () => {
    const calls = fakeServer({ 'GET /api/planer/flats': [HOME] })
    const confirm = vi.fn<(question: string) => boolean>(() => false)
    vi.stubGlobal('confirm', confirm)
    const user = userEvent.setup()
    render(<FlatsPage apiBase="" />)

    await user.click(await screen.findByRole('button', { name: 'Wohnung A löschen' }))

    expect(confirm).toHaveBeenCalledWith(
      'Wohnung „Wohnung A“ löschen? Auch die Anwesenheiten, Mahlzeiten und Reisen dieser Wohnung werden gelöscht.',
    )
    expect(calls.some((call) => call.method === 'DELETE')).toBe(false)
  })

  it('shows a failed delete beside the list', async () => {
    fakeServer({
      'GET /api/planer/flats': [HOME],
      'DELETE /api/planer/flats/f1': failure(500, 'Datei flats.json ist kaputt.'),
    })
    vi.stubGlobal(
      'confirm',
      vi.fn(() => true),
    )
    const user = userEvent.setup()
    render(<FlatsPage apiBase="" />)

    await user.click(await screen.findByRole('button', { name: 'Wohnung A löschen' }))

    expect((await screen.findByRole('alert')).textContent).toBe('Datei flats.json ist kaputt.')
  })
})

const inLanguage = (language: Language) => (
  <LanguageProvider value={language}>
    <FlatsPage apiBase="" />
  </LanguageProvider>
)

describe('flats page in English', () => {
  it('shows English texts and sends the same body as in German', async () => {
    const calls = fakeServer({ 'GET /api/planer/flats': [HOME], 'PUT /api/planer/flats/f1': HOME })
    const user = userEvent.setup()
    render(inLanguage('en'))

    await user.click(await screen.findByRole('button', { name: 'Edit Wohnung A' }))
    expect(screen.getByRole('heading', { name: 'Flats' })).toBeTruthy()
    expect(screen.getByRole('option', { name: 'Travel flat' })).toBeTruthy()
    await user.type(screen.getByLabelText('Name'), ' Nord')
    await user.click(screen.getByRole('button', { name: 'Done' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(calls.find((call) => call.method === 'PUT')?.body).toEqual({
      name: 'Wohnung A Nord',
      type: 'home',
      isPrimary: true,
      address: '',
      notes: '',
    })
  })

  it('keeps typed text and asks the server nothing when the language changes', async () => {
    const calls = fakeServer({ 'GET /api/planer/flats': [HOME] })
    const user = userEvent.setup()
    const { rerender } = render(inLanguage('de'))

    await user.click(await screen.findByRole('button', { name: 'Neue Wohnung' }))
    await user.type(screen.getByLabelText('Name'), 'Waldhaus')
    const before = calls.length
    rerender(inLanguage('en'))

    expect(screen.getByLabelText<HTMLInputElement>('Name').value).toBe('Waldhaus')
    expect(screen.getByRole('heading', { name: 'New flat' })).toBeTruthy()
    expect(calls).toHaveLength(before)
  })

  it('says a failed write in the language that shows now', async () => {
    fakeServer({
      'GET /api/planer/flats': [HOME],
      'DELETE /api/planer/flats/f1': () => new Response('', { status: 500 }),
    })
    vi.stubGlobal(
      'confirm',
      vi.fn(() => true),
    )
    const user = userEvent.setup()
    const { rerender } = render(inLanguage('de'))

    await user.click(await screen.findByRole('button', { name: 'Wohnung A löschen' }))
    expect((await screen.findByRole('alert')).textContent).toBe('Der Server meldet den Fehler 500.')
    rerender(inLanguage('en'))

    expect(screen.getByRole('alert').textContent).toBe('The server reports error 500.')
  })
})
