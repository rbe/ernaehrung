// @vitest-environment happy-dom
// id: ADR-2026-12-25-qth
// id: ADR-2026-12-28-qgc
import { cleanup, render, screen, waitFor, type RenderResult } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { failure, fakeServer, held, type Answer, type Call } from './fakeServer.test.helper'
import { SuggestPage } from './SuggestPage'
import { DAY, job, LOCAL_AI, noAi, RECIPE } from './testData.test.helper'

beforeEach(() => {
  window.history.replaceState(null, '', '/vorschlaege?date=2026-12-25&flatId=f1&mealType=lunch')
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const SOUP = {
  title: 'Linsensuppe',
  description: 'Schnell',
  prepTimeMins: 10,
  ingredients: [{ name: 'Linsen', quantity: '', unit: '' }],
}
const DONE = job('done', { result: { recipes: [SOUP] } })
const ASK = 'POST /api/planer/recipe-suggestions'

const server = (more: Record<string, Answer> = {}) =>
  fakeServer({
    'GET /api/planer/day': DAY,
    'GET /api/planer/ai': LOCAL_AI,
    'GET /api/planer/persons': [],
    'POST /api/planer/recipes': { ...RECIPE, id: 'neu' },
    [ASK]: { id: 'j1' },
    'GET /jobs/j1': DONE,
    'DELETE /jobs/j1': null,
    ...more,
  })

const of = (calls: Call[], method: string, url: string) =>
  calls.filter((call) => call.method === method && call.url === url)
const ask = () => screen.getByRole('button', { name: 'Vorschläge holen' })

describe('suggestion page', () => {
  it('names who receives the question, and asks only after a press', async () => {
    const calls = server()
    const user = userEvent.setup()
    render(<SuggestPage apiBase="" />)

    await screen.findByRole('button', { name: 'Vorschläge holen' })
    expect(screen.getByText('25.12.2026 · Wohnung A')).toBeTruthy()
    expect(screen.getByText('Die Anfrage geht an Ollama (localhost:11434).')).toBeTruthy()
    expect(calls.every((call) => call.method === 'GET')).toBe(true)
    await user.click(ask())

    expect(await screen.findByRole('heading', { name: 'Linsensuppe' })).toBeTruthy()
    expect(calls.filter((call) => call.method === 'POST')).toEqual([
      {
        method: 'POST',
        url: '/api/planer/recipe-suggestions',
        body: { date: '2026-12-25', flatId: 'f1', mealType: 'lunch', count: 3, aiHost: 'localhost:11434' },
      },
    ])
  })

  it('says that a cloud AI is outside this machine', async () => {
    server({ 'GET /api/planer/ai': { ...LOCAL_AI, provider: 'anthropic', host: 'api.anthropic.com', external: true } })
    render(<SuggestPage apiBase="" />)

    expect(
      await screen.findByText('Die Anfrage geht an Anthropic (api.anthropic.com, außerhalb dieses Rechners).'),
    ).toBeTruthy()
  })

  it('shows the new receiver when the settings changed, and asks only after another press', async () => {
    let ai = LOCAL_AI
    const calls = server({
      'GET /api/planer/ai': () => ai,
      [ASK]: failure(409, 'Die KI-Einstellungen haben sich geändert.'),
    })
    const user = userEvent.setup()
    render(<SuggestPage apiBase="" />)

    await screen.findByRole('button', { name: 'Vorschläge holen' })
    ai = { ...LOCAL_AI, provider: 'anthropic', host: 'api.anthropic.com', external: true }
    await user.click(ask())

    expect(await screen.findByText(/an Anthropic \(api\.anthropic\.com, außerhalb/)).toBeTruthy()
    expect(screen.getByRole('alert').textContent).toBe('Die KI-Einstellungen haben sich geändert.')
    expect(of(calls, 'POST', '/api/planer/recipe-suggestions')).toHaveLength(1)
  })

  it('asks below the address that a shell gives, and waits while the question runs', async () => {
    const base = '/api/subsystems/ernaehrung'
    let turns = 0
    const calls = fakeServer({
      [`GET ${base}/api/planer/day`]: DAY,
      [`GET ${base}/api/planer/ai`]: LOCAL_AI,
      [`POST ${base}/api/planer/recipe-suggestions`]: { id: 'j1' },
      [`GET ${base}/jobs/j1`]: () => (++turns === 1 ? job('running') : DONE),
    })
    const user = userEvent.setup()
    render(<SuggestPage apiBase={base} />)

    await user.click(await screen.findByRole('button', { name: 'Vorschläge holen' }))

    expect(await screen.findByRole('heading', { name: 'Linsensuppe' }, { timeout: 3000 })).toBeTruthy()
    expect(of(calls, 'GET', `${base}/jobs/j1`)).toHaveLength(2)
  })

  it('saves a suggestion and links to it with the day', async () => {
    const calls = server()
    const user = userEvent.setup()
    render(<SuggestPage apiBase="" />)

    await user.click(await screen.findByRole('button', { name: 'Vorschläge holen' }))
    const save = await screen.findByRole('button', { name: 'In Rezepte speichern' })
    await user.click(save)

    const link = await screen.findByRole('link', { name: 'Gespeichertes Rezept öffnen' })
    expect(link.getAttribute('href')).toBe('rezept?id=neu&date=2026-12-25&flatId=f1&mealType=lunch')
    expect(document.activeElement).toBe(save)
    await user.click(save)
    const posts = of(calls, 'POST', '/api/planer/recipes')
    expect(posts).toHaveLength(1)
    expect(posts[0].body).toMatchObject({ title: 'Linsensuppe' })
  })

  it.each([
    ['a failed job', { 'GET /jobs/j1': job('failed', { error: 'Der KI-Anbieter meldet einen Fehler.' }) }],
    ['a refused question', { [ASK]: failure(429, 'Der KI-Anbieter meldet einen Fehler.') }],
  ])('shows the message of %s', async (_case, answers) => {
    server(answers)
    const user = userEvent.setup()
    render(<SuggestPage apiBase="" />)

    await user.click(await screen.findByRole('button', { name: 'Vorschläge holen' }))

    expect((await screen.findByRole('alert')).textContent).toBe('Der KI-Anbieter meldet einen Fehler.')
  })

  it('stops the question on „Abbrechen" without an error', async () => {
    const calls = server({ 'GET /jobs/j1': job('running') })
    const user = userEvent.setup()
    render(<SuggestPage apiBase="" />)

    await user.click(await screen.findByRole('button', { name: 'Vorschläge holen' }))
    const running = screen.getByRole('button', { name: 'Suche läuft …' })
    await user.click(running)
    expect(of(calls, 'POST', '/api/planer/recipe-suggestions')).toHaveLength(1)
    await user.click(screen.getByRole('button', { name: 'Abbrechen' }))

    await waitFor(() => expect(of(calls, 'DELETE', '/jobs/j1')).toHaveLength(1))
    expect(document.activeElement).toBe(ask())
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Abbrechen' })).toBeNull()
  })

  it('stops the question when its state cannot be read', async () => {
    const calls = server({ 'GET /jobs/j1': failure(500, 'Der Server meldet den Fehler 500.') })
    const user = userEvent.setup()
    render(<SuggestPage apiBase="" />)

    await user.click(await screen.findByRole('button', { name: 'Vorschläge holen' }))

    expect(await screen.findByRole('alert')).toBeTruthy()
    expect(of(calls, 'DELETE', '/jobs/j1')).toHaveLength(1)
  })

  it('stops a question that starts after „Abbrechen"', async () => {
    const start = held()
    const calls = server({ [ASK]: start.answer })
    const user = userEvent.setup()
    render(<SuggestPage apiBase="" />)

    await user.click(await screen.findByRole('button', { name: 'Vorschläge holen' }))
    await user.click(screen.getByRole('button', { name: 'Abbrechen' }))
    start.resolve({ id: 'j1' })

    await waitFor(() => expect(of(calls, 'DELETE', '/jobs/j1')).toHaveLength(1))
    expect(of(calls, 'GET', '/jobs/j1')).toHaveLength(0)
  })

  it.each([
    ['the page goes away in OrgMe', (page: RenderResult) => page.unmount()],
    ['the browser leaves the page', () => window.dispatchEvent(new Event('pagehide'))],
  ])('stops the question when %s', async (_case, leave) => {
    const calls = server({ 'GET /jobs/j1': job('running') })
    const user = userEvent.setup()
    const page = render(<SuggestPage apiBase="" />)

    await user.click(await screen.findByRole('button', { name: 'Vorschläge holen' }))
    await waitFor(() => expect(of(calls, 'GET', '/jobs/j1')).not.toHaveLength(0))
    leave(page)

    await waitFor(() => expect(of(calls, 'DELETE', '/jobs/j1')).toHaveLength(1))
  })

  it('needs a present person', async () => {
    server({ 'GET /api/planer/day': { ...DAY, presentPersonIds: [] } })
    render(<SuggestPage apiBase="" />)

    expect(
      await screen.findByText(
        'Keine Anwesenheit für diesen Tag und diese Wohnung. Vorschläge brauchen mindestens eine anwesende Person.',
      ),
    ).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Vorschläge holen' })).toBeNull()
  })

  it.each([
    ['not-set-up', 'Für den Essensplaner ist noch keine KI eingerichtet.', /Einstellungen → KI-Einstellungen/],
    ['not-started', 'Der KI-Dienst läuft nicht.', /„make run“ startet ihn/],
    ['failed', 'Der KI-Dienst meldet einen Fehler. Der Grund steht im Protokoll des Servers.', null],
  ] as const)('says why there is no AI in the state %s, and offers no question', async (state, reason, remedy) => {
    server({ 'GET /api/planer/ai': noAi(state) })
    render(<SuggestPage apiBase="" />)

    expect(await screen.findByText(reason)).toBeTruthy()
    if (remedy) expect(screen.getByText(remedy)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Vorschläge holen' })).toBeNull()
  })

  it('checks again after the owner set up an AI', async () => {
    let ai = noAi('not-set-up')
    server({ 'GET /api/planer/ai': () => ai })
    const user = userEvent.setup()
    render(<SuggestPage apiBase="" />)

    const again = await screen.findByRole('button', { name: 'Erneut prüfen' })
    ai = LOCAL_AI
    await user.click(again)

    expect(await screen.findByRole('button', { name: 'Vorschläge holen' })).toBeTruthy()
  })
})
