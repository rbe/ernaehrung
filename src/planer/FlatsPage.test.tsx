// @vitest-environment happy-dom
// id: ADR-2026-12-25-qth
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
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
    await user.click(screen.getByRole('button', { name: 'Speichern' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(calls.find((call) => call.method === 'PUT')?.body).toEqual({
      name: 'Wohnung A Nord',
      type: 'home',
      isPrimary: true,
      address: '',
      notes: '',
    })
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
