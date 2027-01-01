// @vitest-environment happy-dom
// id: ADR-2026-12-25-qth
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Flat } from '../../shared/types'
import { LanguageProvider } from '../language'
import { failure, fakeServer, held } from './fakeServer.test.helper'
import { FridgePage } from './FridgePage'
import { HOME } from './testData.test.helper'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2027, 0, 1, 12))
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const FILLED: Flat = {
  ...HOME,
  fridgeContents: [
    { ingredient: 'Reis' },
    { ingredient: 'Milch', quantity: '1', unit: 'l', expiresAt: '2027-01-05' },
    { ingredient: 'Butter', expiresAt: '2026-12-31' },
    { ingredient: 'Äpfel', expiresAt: '2027-02-30' },
  ],
}
const AWAY: Flat = { ...HOME, id: 'f2', name: 'Ferienwohnung', type: 'travel', isPrimary: false }

describe('fridge page', () => {
  it('shows the fridge of each flat, first what expires first', async () => {
    fakeServer({ 'GET /api/planer/flats': [FILLED, AWAY] })
    render(<FridgePage apiBase="" />)

    expect(await screen.findByRole('heading', { name: 'Ferienwohnung' })).toBeTruthy()
    expect(screen.getByText('Hier ist noch nichts eingetragen.')).toBeTruthy()
    const rows = screen.getAllByRole('listitem').map((row) => row.querySelector('strong')?.textContent)
    expect(rows).toEqual(['Butter', 'Milch', 'Äpfel', 'Reis'])
    expect(screen.getByText('haltbar bis 05.01.2027')).toBeTruthy()
    expect(screen.getByText('haltbar bis 2027-02-30')).toBeTruthy()
    expect(screen.getAllByText('Abgelaufen')).toHaveLength(1)
  })

  it('adds an ingredient to one flat and is ready for the next one', async () => {
    const calls = fakeServer({
      'GET /api/planer/flats': [FILLED, AWAY],
      'PUT /api/planer/flats/f2/fridge/Mehl%2FTyp%20405': { ingredient: 'Mehl/Typ 405' },
    })
    const user = userEvent.setup()
    render(<FridgePage apiBase="" />)

    const form = within(await screen.findByRole('form', { name: 'Zutat in Ferienwohnung eintragen' }))
    const name = form.getByLabelText<HTMLInputElement>('Zutat')
    await user.type(name, ' Mehl/Typ 405 ')
    await user.type(form.getByLabelText('Menge (optional)'), '1')
    await user.click(form.getByRole('button', { name: 'Hinzufügen' }))

    await waitFor(() => expect(name.value).toBe(''))
    expect(calls.find((call) => call.method === 'PUT')?.body).toEqual({ quantity: '1' })
    await waitFor(() => expect(calls.filter((call) => call.method === 'GET')).toHaveLength(2))
    expect(document.activeElement).toBe(name)
  })

  it('refuses a name that is already there, with a text at the field', async () => {
    const calls = fakeServer({ 'GET /api/planer/flats': [FILLED] })
    const user = userEvent.setup()
    render(<FridgePage apiBase="" />)

    const name = await screen.findByLabelText('Zutat')
    await user.type(name, 'milch{Enter}')

    const problem = screen.getByRole('alert')
    expect(problem.textContent).toBe('„milch“ steht schon in der Liste. Ändere dort den Eintrag.')
    expect(name.getAttribute('aria-describedby')).toBe(problem.id)
    expect(calls.some((call) => call.method === 'PUT')).toBe(false)
    await user.type(name, 'reis')
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('changes the amount and the date, and sends no empty field', async () => {
    const calls = fakeServer({
      'GET /api/planer/flats': [FILLED],
      'PUT /api/planer/flats/f1/fridge/Milch': { ingredient: 'Milch' },
    })
    const user = userEvent.setup()
    render(<FridgePage apiBase="" />)

    await user.click(await screen.findByRole('button', { name: 'Milch bearbeiten' }))
    const dialog = within(screen.getByRole('dialog'))
    expect(dialog.getByLabelText<HTMLInputElement>('Haltbar bis (optional)').value).toBe('2027-01-05')
    await user.clear(dialog.getByLabelText('Menge (optional)'))
    await user.click(dialog.getByRole('button', { name: 'Speichern' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(calls.find((call) => call.method === 'PUT')?.body).toEqual({ unit: 'l', expiresAt: '2027-01-05' })
  })

  it('removes an ingredient, and loads the list again when another window was faster', async () => {
    const calls = fakeServer({
      'GET /api/planer/flats': () => [calls.some((call) => call.method === 'DELETE') ? HOME : FILLED],
      'DELETE /api/planer/flats/f1/fridge/Milch': failure(404, 'Diese Zutat ist nicht mehr im Kühlschrank.'),
    })
    const user = userEvent.setup()
    render(<FridgePage apiBase="" />)

    await user.click(await screen.findByRole('button', { name: 'Milch entfernen' }))

    expect((await screen.findByRole('alert')).textContent).toBe('Diese Zutat ist nicht mehr im Kühlschrank.')
    expect(screen.queryByText('Milch')).toBeNull()
  })

  it('removes an ingredient and moves the focus off the buttons, so that a second Enter removes nothing', async () => {
    const calls = fakeServer({
      'GET /api/planer/flats': () => [
        calls.some((call) => call.method === 'DELETE')
          ? { ...FILLED, fridgeContents: FILLED.fridgeContents.filter((item) => item.ingredient !== 'Butter') }
          : FILLED,
      ],
      'DELETE /api/planer/flats/f1/fridge/Butter': null,
    })
    const user = userEvent.setup()
    render(<FridgePage apiBase="" />)

    await user.click(await screen.findByRole('button', { name: 'Butter entfernen' }))
    const group = screen.getByRole('group', { name: 'Wohnung A' })
    await waitFor(() => expect(document.activeElement).toBe(group))
    await user.keyboard('{Enter}')

    expect(screen.queryByText('Butter')).toBeNull()
    expect(calls.filter((call) => call.method === 'DELETE')).toHaveLength(1)
  })

  it('leaves the focus in the form when the person types there while a removal runs', async () => {
    const removal = held()
    const calls = fakeServer({
      'GET /api/planer/flats': () => [calls.some((call) => call.method === 'DELETE') ? HOME : FILLED],
      'DELETE /api/planer/flats/f1/fridge/Butter': removal.answer,
    })
    const user = userEvent.setup()
    render(<FridgePage apiBase="" />)

    await user.click(await screen.findByRole('button', { name: 'Butter entfernen' }))
    const name = screen.getByLabelText('Zutat')
    await user.type(name, 'Eier')
    removal.resolve(null)

    await waitFor(() => expect(screen.queryByText('Butter')).toBeNull())
    expect(document.activeElement).toBe(name)
  })

  it('gives the focus back to the same ingredient when a new date changes the order', async () => {
    const calls = fakeServer({
      'GET /api/planer/flats': () => [
        calls.some((call) => call.method === 'PUT')
          ? { ...FILLED, fridgeContents: [{ ingredient: 'Butter' }, ...FILLED.fridgeContents.slice(0, 2)] }
          : FILLED,
      ],
      'PUT /api/planer/flats/f1/fridge/Butter': { ingredient: 'Butter' },
    })
    const user = userEvent.setup()
    render(<FridgePage apiBase="" />)

    await user.click(await screen.findByRole('button', { name: 'Butter bearbeiten' }))
    await user.clear(within(screen.getByRole('dialog')).getByLabelText('Haltbar bis (optional)'))
    await user.click(screen.getByRole('button', { name: 'Speichern' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Butter bearbeiten' }))
  })

  it('keeps what the person typed when the write fails', async () => {
    fakeServer({
      'GET /api/planer/flats': [HOME],
      'PUT /api/planer/flats/f1/fridge/Eier': failure(500, 'Datei flats.json ist kaputt.'),
    })
    const user = userEvent.setup()
    render(<FridgePage apiBase="" />)

    const name = await screen.findByLabelText<HTMLInputElement>('Zutat')
    await user.type(name, 'Eier{Enter}')

    expect((await screen.findByRole('alert')).textContent).toBe('Datei flats.json ist kaputt.')
    expect(name.value).toBe('Eier')
  })

  it('links to the flats when there is none', async () => {
    fakeServer({ 'GET /api/planer/flats': [] })
    render(<FridgePage apiBase="" />)
    expect((await screen.findByRole('link', { name: 'Zu den Wohnungen' })).getAttribute('href')).toBe('wohnungen')
  })

  it('shows English texts and dates', async () => {
    fakeServer({ 'GET /api/planer/flats': [FILLED] })
    render(
      <LanguageProvider value="en">
        <FridgePage apiBase="" />
      </LanguageProvider>,
    )
    expect(await screen.findByRole('heading', { name: 'Fridge' })).toBeTruthy()
    expect(screen.getByText('best before 05/01/2027')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Remove Milch' })).toBeTruthy()
  })
})
