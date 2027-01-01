// @vitest-environment happy-dom
// id: ADR-2026-12-25-qth
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Onboarding } from '../../shared/types'
import { LanguageProvider } from '../language'
import { fakeServer, held, type Call } from './fakeServer.test.helper'
import { SetupPage } from './SetupPage'
import { proposals } from './ShellPersons'
import { ANNA, HOME, PROFILE, shellPerson } from './testData.test.helper'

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
    render(<SetupPage apiBase="" persons={async () => ['anna ', 'Cleo'].map(shellPerson)} />)

    const cleo = await screen.findByRole('button', { name: 'Cleo übernehmen' })
    expect(screen.queryByRole('button', { name: /^anna/i })).toBeNull()
    expect(calls.some((call) => call.method === 'POST')).toBe(false)
    await user.click(cleo)

    expect(calls.find((call) => call.method === 'POST')?.body).toEqual({ name: 'Cleo', orgmePerson: 'id-Cleo' })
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
    const known = ['Zoe', 'Ärne', 'zoe', ' ', 'ANNA'].map(shellPerson)
    expect(proposals(known, [ANNA]).map(({ name }) => name)).toEqual(['Ärne', 'zoe'])
  })

  // id: ADR-2026-12-25-qth
  it('links no person when two persons of the shell have the name, and hides a linked person', () => {
    const known = [shellPerson('Zoe'), { ...shellPerson('zoe'), id: 'id-2' }, shellPerson('Annabell')]
    expect(proposals(known, [{ ...ANNA, orgmePerson: 'id-Annabell' }])).toEqual([{ name: 'zoe' }])
    // Also when one of the two is linked already.
    expect(proposals(known, [{ ...ANNA, orgmePerson: 'id-2' }])).toEqual([
      { name: 'Annabell', id: 'id-Annabell' },
      { name: 'Zoe' },
    ])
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

function setup(step: Onboarding['currentStep'], answers: Record<string, unknown>) {
  return fakeServer({
    'GET /api/planer/onboarding': { currentStep: step, status: 'pending' },
    'GET /api/planer/persons': [ANNA],
    'GET /api/planer/flats': [],
    'GET /api/planer/profiles': [PROFILE],
    ...answers,
  })
}

describe('a write of the setup that still runs', () => {
  it('keeps the focus and the step, and takes no second press', async () => {
    const write = held()
    const calls = setup('flats', { 'PUT /api/planer/onboarding': write.answer })
    const user = userEvent.setup()
    render(<SetupPage apiBase="" />)

    const next = await screen.findByRole('button', { name: 'Weiter' })
    await user.click(next)
    expect(document.activeElement).toBe(next)
    expect(next.getAttribute('aria-busy')).toBe('true')
    expect(next.hasAttribute('disabled')).toBe(false)
    await user.click(next)

    expect(screen.getByRole('heading', { name: 'Ernährungsprofile' })).toBeTruthy()
    expect(puts(calls)).toEqual([{ currentStep: 'profiles' }])
    write.resolve({})
    await waitFor(() => expect(next.getAttribute('aria-busy')).toBeNull())
  })

  it('keeps the focus on a colour and shows the stored one', async () => {
    const write = held()
    const calls = setup('persons', { 'PUT /api/planer/persons/p1': write.answer })
    const user = userEvent.setup()
    render(<SetupPage apiBase="" />)

    const group = await screen.findByRole('group', { name: 'Farbe für Anna' })
    const radio = (name: string) => within(group).getByRole<HTMLInputElement>('radio', { name })
    await user.click(radio('Blau'))
    expect(document.activeElement).toBe(radio('Blau'))
    expect(radio('Blau').hasAttribute('disabled')).toBe(false)
    await user.click(radio('Grün'))

    expect(radio('Indigo').checked).toBe(true)
    expect(radio('Grün').checked).toBe(false)
    expect(puts(calls)).toEqual([{ color: '#1d4ed8' }])
    write.resolve(ANNA)
  })

  it('keeps the focus on the profile select and shows the stored profile', async () => {
    const write = held()
    const other = { ...PROFILE, id: 'prof2', name: 'Vegan' }
    const calls = setup('profiles', {
      'GET /api/planer/profiles': [PROFILE, other],
      'PUT /api/planer/profiles/prof1': write.answer,
    })
    const user = userEvent.setup()
    render(<SetupPage apiBase="" />)

    const select = await screen.findByLabelText<HTMLSelectElement>('Profil für Anna')
    await user.selectOptions(select, 'prof1')
    expect(document.activeElement).toBe(select)
    expect(select.hasAttribute('disabled')).toBe(false)
    await user.selectOptions(select, 'prof2')

    expect(select.value).toBe('')
    expect(puts(calls)).toEqual([{ assignedTo: ['p1'] }])
    write.resolve(PROFILE)
  })
})

describe('profile of a person', () => {
  it('takes the person out of the old profile', async () => {
    const old = { ...PROFILE, assignedTo: ['p1'] }
    const other = { ...PROFILE, id: 'prof2', name: 'Vegan' }
    const calls = setup('profiles', {
      'GET /api/planer/profiles': [old, other],
      'PUT /api/planer/profiles/prof1': PROFILE,
      'PUT /api/planer/profiles/prof2': other,
    })
    const user = userEvent.setup()
    render(<SetupPage apiBase="" />)

    await user.selectOptions(await screen.findByLabelText('Profil für Anna'), 'prof2')

    await waitFor(() => expect(puts(calls)).toEqual([{ assignedTo: [] }, { assignedTo: ['p1'] }]))
    expect(calls.filter((call) => call.method === 'PUT').map((call) => call.url)).toEqual([
      '/api/planer/profiles/prof1',
      '/api/planer/profiles/prof2',
    ])
  })
})

describe('suggestions for flats', () => {
  it('leaves out a name that a flat has', async () => {
    setup('flats', { 'GET /api/planer/flats': [{ ...HOME, name: ' wohnung a ' }] })
    render(<SetupPage apiBase="" />)

    expect(await screen.findByRole('button', { name: 'Wohnung B übernehmen' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Wohnung A übernehmen' })).toBeNull()
  })
})

const inEnglish = () => (
  <LanguageProvider value="en">
    <SetupPage apiBase="" />
  </LanguageProvider>
)

describe('guided setup in English', () => {
  it('stores a suggested flat under the English name that shows', async () => {
    const calls = fakeServer({
      'GET /api/planer/onboarding': { currentStep: 'flats', status: 'pending' },
      'GET /api/planer/persons': [ANNA],
      'GET /api/planer/flats': [],
      'GET /api/planer/profiles': [],
      'POST /api/planer/flats': HOME,
    })
    const user = userEvent.setup()
    render(inEnglish())

    await user.click(await screen.findByRole('button', { name: 'Add Flat A' }))
    await user.click(screen.getByRole('button', { name: 'Create' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(calls.find((call) => call.method === 'POST')?.body).toMatchObject({ name: 'Flat A', type: 'home' })
  })

  it('does not suggest a flat that exists under its German name', async () => {
    fakeServer({
      'GET /api/planer/onboarding': { currentStep: 'flats', status: 'pending' },
      'GET /api/planer/persons': [ANNA],
      'GET /api/planer/flats': [HOME],
      'GET /api/planer/profiles': [],
    })
    render(inEnglish())

    expect(await screen.findByRole('button', { name: 'Add Flat B' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Add Flat A' })).toBeNull()
  })
})
