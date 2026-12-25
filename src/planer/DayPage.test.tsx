// @vitest-environment happy-dom
// id: ADR-2026-12-25-qth
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DayPage } from './DayPage'
import { failure, fakeServer } from './fakeServer.test.helper'
import { DAY } from './testData.test.helper'

beforeEach(() => {
  window.history.replaceState(null, '', '/tag?date=2026-12-25&flatId=f1')
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

/** True when the page asks to stay. */
function warnsOnLeave(): boolean {
  const event = new Event('beforeunload', { cancelable: true })
  window.dispatchEvent(event)
  return event.defaultPrevented
}

describe('day page', () => {
  it('marks ingredients by text, drops empty meals, and warns only while edits are unsaved', async () => {
    const calls = fakeServer({ 'GET /api/planer/day': DAY, 'PUT /api/planer/mealplans/2026-12-25/f1': {} })
    const user = userEvent.setup()
    render(<DayPage apiBase="" />)

    await user.click(await screen.findByRole('button', { name: 'Frühstück hinzufügen' }))
    await user.click(screen.getByRole('button', { name: 'Abendessen hinzufügen' }))
    await user.click(screen.getAllByRole('button', { name: 'Zutat hinzufügen' })[1])
    await user.type(screen.getByLabelText('Zutat'), 'Hackfleisch')
    expect(screen.getByText('Ausgeschlossen')).toBeTruthy()
    await user.clear(screen.getByLabelText('Zutat'))
    await user.type(screen.getByLabelText('Zutat'), 'Butter')
    expect(screen.getByText('Im Kühlschrank')).toBeTruthy()
    expect(warnsOnLeave()).toBe(true)
    await user.click(screen.getByRole('button', { name: 'Speichern' }))

    await screen.findByText('Gespeichert.')
    expect(warnsOnLeave()).toBe(false)
    expect(calls.find((call) => call.method === 'PUT')?.body).toMatchObject({
      meals: [{ type: 'dinner', plannedBy: 'p1', ingredients: [{ name: 'Butter' }] }],
    })
  })

  it('keeps the edits and names the problem when the write fails', async () => {
    fakeServer({
      'GET /api/planer/day': DAY,
      'PUT /api/planer/mealplans/2026-12-25/f1': failure(400, 'Das Feld meals ist ungültig.'),
    })
    const user = userEvent.setup()
    render(<DayPage apiBase="" />)

    await user.click(await screen.findByRole('button', { name: 'Snack hinzufügen' }))
    await user.type(screen.getByLabelText('Gerichtname'), 'Apfel')
    await user.click(screen.getByRole('button', { name: 'Speichern' }))

    expect((await screen.findByRole('alert')).textContent).toBe('Das Feld meals ist ungültig.')
    expect(screen.getByDisplayValue('Apfel')).toBeTruthy()
  })

  it('says when nobody is there and links to the week', async () => {
    fakeServer({ 'GET /api/planer/day': { ...DAY, presentPersonIds: [] } })
    render(<DayPage apiBase="" />)

    expect(await screen.findByText('Keine Anwesenheit für diesen Tag und diese Wohnung')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Zum Wochenplan' }).getAttribute('href')).toBe('woche')
    expect(screen.queryByRole('button', { name: 'Speichern' })).toBeNull()
  })

  it('says that a connection failed', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Promise.reject(new TypeError('failed'))),
    )
    render(<DayPage apiBase="" />)

    expect((await screen.findByRole('alert')).textContent).toContain('Der Server antwortet nicht.')
  })
})
