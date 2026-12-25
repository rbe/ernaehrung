// @vitest-environment happy-dom
// id: ADR-2026-12-25-qth
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Onboarding } from '../../shared/types'
import { failure, fakeServer, type Answer } from './fakeServer.test.helper'
import { ANNA, BEN, HOME } from './testData.test.helper'
import { WeekPage } from './WeekPage'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 25, 12))
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const PENDING: Onboarding = { currentStep: 'persons', status: 'pending' }

function server(answers: Record<string, Answer> = {}) {
  return fakeServer({
    'GET /api/planer/onboarding': PENDING,
    'GET /api/planer/persons': [ANNA, BEN],
    'GET /api/planer/flats': [HOME],
    'GET /api/planer/week': {
      weekStart: '2026-12-21',
      weekEnd: '2026-12-27',
      cells: [{ personId: 'p1', date: '2026-12-25', flatId: 'f1' }],
      trips: [],
    },
    'PUT /api/planer/presence/2026-12-24/p2': {},
    'DELETE /api/planer/presence/2026-12-25/p1': null,
    ...answers,
  })
}

const replaced = () => vi.spyOn(window.location, 'replace').mockImplementation(() => {})

describe('guided setup from the week page', () => {
  it('opens when the setup is pending and the planner is not set up', async () => {
    server({ 'GET /api/planer/flats': [] })
    const replace = replaced()
    render(<WeekPage apiBase="" />)

    await waitFor(() => expect(replace).toHaveBeenCalledWith('einrichtung'))
  })

  it('opens when there is one person and one flat', async () => {
    server({ 'GET /api/planer/persons': [ANNA] })
    const replace = replaced()
    render(<WeekPage apiBase="" />)

    await waitFor(() => expect(replace).toHaveBeenCalledWith('einrichtung'))
  })

  it.each([
    ['the setup is completed', { 'GET /api/planer/onboarding': { currentStep: 'done', status: 'completed' } }],
    ['the setup was skipped', { 'GET /api/planer/onboarding': { currentStep: 'persons', status: 'skipped' } }],
    ['a read failed', { 'GET /api/planer/onboarding': failure(500, 'Datei onboarding.json ist kaputt.') }],
  ])('stays when %s', async (_case, answers) => {
    server({ 'GET /api/planer/persons': [ANNA], ...answers })
    const replace = replaced()
    render(<WeekPage apiBase="" />)

    await waitFor(() => expect(screen.queryByText('Lädt …')).toBeNull())
    expect(replace).not.toHaveBeenCalled()
  })

  it('links the empty state to the flats and to the setup with relative links', async () => {
    server({ 'GET /api/planer/flats': [], 'GET /api/planer/onboarding': { currentStep: 'done', status: 'skipped' } })
    render(<WeekPage apiBase="" />)

    expect((await screen.findByRole('link', { name: 'Wohnungen verwalten' })).getAttribute('href')).toBe('wohnungen')
    expect(screen.getByRole('link', { name: 'Einrichtung starten' }).getAttribute('href')).toBe('einrichtung')
  })
})

describe('presence in the week', () => {
  it('sets a presence and shows the reloaded week', async () => {
    const calls = server()
    const user = userEvent.setup()
    render(<WeekPage apiBase="" />)

    await user.click(await screen.findByRole('button', { name: 'Ben am 24.12.2026 ohne Eintrag' }))
    await user.selectOptions(screen.getByLabelText('Wohnung'), 'f1')
    await user.click(screen.getByRole('button', { name: 'Speichern' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(calls.find((call) => call.method === 'PUT')?.body).toEqual({ flatId: 'f1' })
    expect(calls.filter((call) => call.url === '/api/planer/week?date=2026-12-21')).toHaveLength(2)
  })

  it('opens the stored day and removes a presence', async () => {
    const calls = server()
    const user = userEvent.setup()
    render(<WeekPage apiBase="" />)

    await user.click(await screen.findByRole('button', { name: 'Anna am 25.12.2026 bei Wohnung A' }))
    expect(screen.getByRole('link', { name: 'Tag öffnen' }).getAttribute('href')).toBe('tag?date=2026-12-25&flatId=f1')
    await user.selectOptions(screen.getByLabelText('Wohnung'), '')
    await user.click(screen.getByRole('button', { name: 'Speichern' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(calls.some((call) => call.method === 'DELETE')).toBe(true)
  })

  it('shows a load error with a retry that loads again', async () => {
    let fail = true
    server({
      'GET /api/planer/week': () => {
        if (fail) return failure(500, 'Datei presence_2026-12.json ist kaputt.')()
        return { weekStart: '2026-12-21', weekEnd: '2026-12-27', cells: [], trips: [] }
      },
    })
    const user = userEvent.setup()
    render(<WeekPage apiBase="" />)

    expect((await screen.findByRole('alert')).textContent).toContain('Datei presence_2026-12.json ist kaputt.')
    fail = false
    await user.click(screen.getByRole('button', { name: 'Erneut laden' }))

    expect(await screen.findByRole('table')).toBeTruthy()
    expect(screen.queryByRole('alert')).toBeNull()
  })
})

const weekWith = (presence: object) => ({
  weekStart: '2026-12-21',
  weekEnd: '2026-12-27',
  cells: [{ personId: 'p1', date: '2026-12-25', ...presence }],
  trips: [],
})

describe('a stored presence', () => {
  it('counts as no entry when its flat is gone', async () => {
    const calls = server({ 'GET /api/planer/week': weekWith({ flatId: 'gone' }) })
    const user = userEvent.setup()
    render(<WeekPage apiBase="" />)

    await user.click(await screen.findByRole('button', { name: 'Anna am 25.12.2026 ohne Eintrag' }))
    expect(screen.getByLabelText<HTMLSelectElement>('Wohnung').value).toBe('')
    expect(screen.queryByRole('link', { name: 'Tag öffnen' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Speichern' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(calls.filter((call) => call.method !== 'GET').map((call) => call.method)).toEqual(['DELETE'])
  })

  it('keeps its trip and its origin when the flat stays', async () => {
    const presence = { flatId: 'f1', tripId: 't1', travelOriginFlatId: 'f2' }
    const calls = server({
      'GET /api/planer/week': weekWith(presence),
      'PUT /api/planer/presence/2026-12-25/p1': {},
    })
    const user = userEvent.setup()
    render(<WeekPage apiBase="" />)

    await user.click(await screen.findByRole('button', { name: 'Anna am 25.12.2026 bei Wohnung A' }))
    await user.click(screen.getByRole('button', { name: 'Speichern' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(calls.find((call) => call.method === 'PUT')?.body).toEqual(presence)
  })
})
