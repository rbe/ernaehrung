// @vitest-environment happy-dom
// id: ADR-2026-12-25-qth
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { failure, fakeServer } from './fakeServer.test.helper'
import { PersonsPage } from './PersonsPage'
import { ANNA } from './testData.test.helper'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('persons page', () => {
  it('names the colour and says what a delete takes with it, under apiBase', async () => {
    const calls = fakeServer({ 'GET /sub/api/planer/persons': [ANNA], 'DELETE /sub/api/planer/persons/p1': null })
    const confirm = vi.fn<(question: string) => boolean>(() => true)
    vi.stubGlobal('confirm', confirm)
    const user = userEvent.setup()
    render(<PersonsPage apiBase="/sub" />)

    const remove = await screen.findByRole('button', { name: 'Anna löschen' })
    expect(screen.getByRole('listitem').textContent).toContain('Anna · Indigo')
    await user.click(remove)

    expect(confirm.mock.calls[0][0]).toContain('Anwesenheiten, Abstimmungen und Zuordnungen')
    expect(calls.map((call) => `${call.method} ${call.url}`)).toContain('DELETE /sub/api/planer/persons/p1')
  })

  it('creates a person and shows the error of the server beside the form', async () => {
    const calls = fakeServer({
      'GET /api/planer/persons': [],
      'POST /api/planer/persons': failure(400, 'Das Feld name ist ungültig.'),
    })
    const user = userEvent.setup()
    render(<PersonsPage apiBase="" />)

    await user.type(await screen.findByLabelText('Neue Person'), 'Cleo')
    await user.click(screen.getByLabelText('Blau'))
    await user.click(screen.getByRole('button', { name: 'Person hinzufügen' }))

    expect((await screen.findByRole('alert')).textContent).toBe('Das Feld name ist ungültig.')
    expect(calls.find((call) => call.method === 'POST')?.body).toEqual({ name: 'Cleo', color: '#1d4ed8' })
  })
})
