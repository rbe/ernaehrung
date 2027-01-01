// @vitest-environment happy-dom
// id: ADR-2026-12-25-qth
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Person } from '../../shared/types'
import { failure, fakeServer } from './fakeServer.test.helper'
import { PersonsPage } from './PersonsPage'
import { ANNA, shellPerson } from './testData.test.helper'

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

// id: ADR-2026-12-25-qth
describe('the link of a person to OrgMe', () => {
  const PUT = 'PUT /api/planer/persons/p1'
  const puts = (calls: ReturnType<typeof fakeServer>) =>
    calls.filter(({ method }) => method === 'PUT').map(({ body }) => body)

  function open(person: Person, names?: string[]) {
    const calls = fakeServer({ 'GET /api/planer/persons': [person], [PUT]: person })
    render(<PersonsPage apiBase="" persons={names && (async () => names.map(shellPerson))} />)
    return { calls, user: userEvent.setup() }
  }

  it('suggests an equal name and links only after a click', async () => {
    const { calls, user } = open(ANNA, ['anna ', 'Cleo'])
    const link = await screen.findByRole('button', { name: /^Anna mit anna/ })
    expect(screen.queryByRole('button', { name: /Cleo/ })).toBeNull()
    expect(puts(calls)).toEqual([])
    await user.click(link)
    expect(puts(calls)).toEqual([{ orgmePerson: 'id-anna ' }])
  })

  it('links another person that the owner chooses in the dialog', async () => {
    const { calls, user } = open(ANNA, ['Cleo'])
    await user.click(await screen.findByRole('button', { name: 'Anna bearbeiten' }))
    await user.selectOptions(await screen.findByLabelText('Person in OrgMe'), 'Cleo')
    await user.click(screen.getByRole('button', { name: 'Fertig' }))
    expect(puts(calls)).toEqual([{ name: 'Anna', color: ANNA.color, orgmePerson: 'id-Cleo' }])
  })

  it('leads to the linked person and removes the link', async () => {
    const { calls, user } = open({ ...ANNA, orgmePerson: 'id-Cleo' }, ['Anna', 'Cleo'])
    expect((await screen.findByRole('link', { name: 'Cleo' })).getAttribute('href')).toBe('/entity/id-Cleo')
    expect(screen.queryByText('Gleicher Name in OrgMe:')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Verknüpfung von Anna mit OrgMe entfernen' }))
    expect(puts(calls)).toEqual([{ orgmePerson: null }])
  })

  it('removes the link in the dialog with the choice of nobody', async () => {
    const { calls, user } = open({ ...ANNA, orgmePerson: 'id-Cleo' }, ['Cleo'])
    await user.click(await screen.findByRole('button', { name: 'Anna bearbeiten' }))
    await user.selectOptions(await screen.findByLabelText('Person in OrgMe'), 'Keine')
    await user.click(screen.getByRole('button', { name: 'Fertig' }))
    expect(puts(calls)).toEqual([{ name: 'Anna', color: ANNA.color, orgmePerson: null }])
  })

  it('sends the old link again when the owner changes it back', async () => {
    const { calls, user } = open({ ...ANNA, orgmePerson: 'id-Cleo' }, ['Cleo'])
    await user.click(await screen.findByRole('button', { name: 'Anna bearbeiten' }))
    const choice = await screen.findByLabelText('Person in OrgMe')
    await user.selectOptions(choice, 'Keine')
    await user.tab()
    await waitFor(() => expect(puts(calls)).toHaveLength(1))
    await user.selectOptions(choice, 'Cleo')
    await user.click(screen.getByRole('button', { name: 'Fertig' }))
    await waitFor(() => expect(puts(calls)).toMatchObject([{ orgmePerson: null }, { orgmePerson: 'id-Cleo' }]))
  })

  it('numbers two persons of OrgMe with one name', async () => {
    const { calls, user } = open(ANNA, ['Anna', 'anna'])
    await user.click(await screen.findByRole('button', { name: 'Anna mit anna (2) in OrgMe verknüpfen' }))
    expect(puts(calls)).toEqual([{ orgmePerson: 'id-anna' }])
  })

  it('keeps the focus on the button after a click on it', async () => {
    let person: Person = ANNA
    fakeServer({
      'GET /api/planer/persons': () => [person],
      [PUT]: () => (person = { ...ANNA, orgmePerson: 'id-Anna' }),
    })
    const user = userEvent.setup()
    render(<PersonsPage apiBase="" persons={async () => [shellPerson('Anna')]} />)
    await user.click(await screen.findByRole('button', { name: 'Anna mit Anna in OrgMe verknüpfen' }))
    const unlink = await screen.findByRole('button', { name: /^Verknüpfung von Anna/ })
    expect(document.activeElement).toBe(unlink)
  })

  it('says that a linked person is deleted, and another change of the person keeps the link', async () => {
    const { calls, user } = open({ ...ANNA, orgmePerson: 'id-gone' }, ['Cleo'])
    expect(await screen.findByText('Die verknüpfte Person ist in OrgMe gelöscht.')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Anna bearbeiten' }))
    await user.type(screen.getByLabelText('Name'), '-Lena')
    await user.click(screen.getByRole('button', { name: 'Fertig' }))
    expect(puts(calls)).toEqual([{ name: 'Anna-Lena', color: ANNA.color }])
  })

  it('does not say deleted when the persons of OrgMe did not load', async () => {
    fakeServer({ 'GET /api/planer/persons': [{ ...ANNA, orgmePerson: 'id-Cleo' }] })
    render(<PersonsPage apiBase="" persons={() => Promise.reject(new Error('kaputt'))} />)
    expect(await screen.findByText('Die Personen aus OrgMe wurden nicht geladen.')).toBeTruthy()
    expect(screen.queryByText(/in OrgMe gelöscht/)).toBeNull()
  })

  it('shows nothing of OrgMe on its own', async () => {
    const { user } = open({ ...ANNA, orgmePerson: 'id-Cleo' })
    await user.click(await screen.findByRole('button', { name: 'Anna bearbeiten' }))
    expect(screen.queryByText(/OrgMe/)).toBeNull()
  })
})
