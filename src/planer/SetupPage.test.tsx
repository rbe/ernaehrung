// @vitest-environment happy-dom
// id: ADR-2026-12-25-qth
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Onboarding } from '../../shared/types'
import { fakeServer, type Call } from './fakeServer.test.helper'
import { SetupPage } from './SetupPage'
import { proposedNames } from './ShellPersons'
import { ANNA, PROFILE } from './testData.test.helper'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function server(currentStep: Onboarding['currentStep']) {
  return fakeServer({
    'GET /api/planer/onboarding': { currentStep, status: 'pending' },
    'GET /api/planer/persons': [ANNA],
    'GET /api/planer/flats': [],
    'GET /api/planer/profiles': [PROFILE],
    'PUT /api/planer/onboarding': { currentStep, status: 'pending' },
    'PUT /api/planer/profiles/prof1': PROFILE,
  })
}

const puts = (calls: Call[]) => calls.filter((call) => call.method === 'PUT').map((call) => call.body)

describe('guided setup', () => {
  it('resumes at the stored step', async () => {
    server('profiles')
    render(<SetupPage apiBase="" />)

    expect(await screen.findByRole('heading', { name: 'Ernährungsprofile' })).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'Wer plant mit?' })).toBeNull()
    expect(document.querySelector('[aria-current="step"]')?.textContent).toContain('Profile')
  })

  it('assigns a profile to a person', async () => {
    const calls = server('profiles')
    const user = userEvent.setup()
    render(<SetupPage apiBase="" />)

    await user.selectOptions(await screen.findByLabelText('Profil für Anna'), 'prof1')

    expect(puts(calls)).toEqual([{ assignedTo: ['p1'] }])
  })

  it.each([
    ['persons', 'Überspringen', { status: 'skipped' }],
    ['done', 'Zum Wochenplan', { currentStep: 'done', status: 'completed' }],
  ] as const)('at %s, „%s" settles the setup and opens the week', async (step, button, body) => {
    const calls = server(step)
    const replace = vi.spyOn(window.location, 'replace').mockImplementation(() => {})
    const user = userEvent.setup()
    render(<SetupPage apiBase="" />)

    await screen.findByRole('button', { name: step === 'done' ? button : 'Weiter' })
    await user.click(screen.getByRole('button', { name: button }))

    await waitFor(() => expect(replace).toHaveBeenCalledWith('woche'))
    expect(puts(calls)).toEqual([body])
  })

  it('offers the persons of the shell and stores a name only after a click', async () => {
    const calls = fakeServer({
      'GET /api/planer/onboarding': { currentStep: 'persons', status: 'pending' },
      'GET /api/planer/persons': [ANNA],
      'GET /api/planer/flats': [],
      'GET /api/planer/profiles': [],
      'POST /api/planer/persons': { id: 'p3', name: 'Cleo', color: '#0f766e' },
    })
    const user = userEvent.setup()
    render(<SetupPage apiBase="" persons={async () => [{ name: 'anna ' }, { name: 'Cleo' }]} />)

    const cleo = await screen.findByRole('button', { name: 'Cleo übernehmen' })
    expect(screen.queryByRole('button', { name: /^anna/i })).toBeNull()
    expect(calls.some((call) => call.method === 'POST')).toBe(false)
    await user.click(cleo)

    expect(calls.find((call) => call.method === 'POST')?.body).toEqual({ name: 'Cleo' })
  })

  it('has no proposals without a shell, and works when the shell does not answer', async () => {
    server('persons')
    const alone = render(<SetupPage apiBase="" />)
    await screen.findByLabelText('Neue Person')
    expect(screen.queryByText('Vorschläge aus OrgMe')).toBeNull()
    alone.unmount()

    render(<SetupPage apiBase="" persons={() => Promise.reject(new Error('kaputt'))} />)
    expect(await screen.findByRole('button', { name: 'Erneut laden' })).toBeTruthy()
    expect(screen.getByLabelText('Neue Person')).toBeTruthy()
  })

  it('proposes each name once, sorted, without the persons of the planner', () => {
    const known = ['Zoe', 'Ärne', 'zoe', ' ', 'ANNA'].map((name) => ({ name }))
    expect(proposedNames(known, [ANNA])).toEqual(['Ärne', 'Zoe'])
  })

  it('stores the next step when the person goes on', async () => {
    const calls = server('persons')
    const user = userEvent.setup()
    render(<SetupPage apiBase="" />)

    await user.click(await screen.findByRole('button', { name: 'Weiter' }))

    expect(puts(calls)).toEqual([{ currentStep: 'flats' }])
    expect(screen.getByRole('heading', { name: 'Eure Wohnungen' })).toBeTruthy()
  })
})
