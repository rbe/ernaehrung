// @vitest-environment happy-dom
// id: ADR-2026-12-25-qth
import type { AiQuestion } from '@rbe/orgme-contract'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeServer } from './fakeServer.test.helper'
import { SuggestPage } from './SuggestPage'
import { DAY, RECIPE } from './testData.test.helper'

beforeEach(() => {
  window.history.replaceState(null, '', '/vorschlaege?date=2026-12-25&flatId=f1&mealType=lunch')
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const REPLY = JSON.stringify([
  { title: 'Linsensuppe', description: 'Schnell', prepTimeMins: 10, ingredients: [{ name: 'Linsen' }] },
])

const server = (day = DAY) =>
  fakeServer({
    'GET /api/planer/day': day,
    'GET /api/planer/persons': [],
    'POST /api/planer/recipes': { ...RECIPE, id: 'neu' },
  })

/** An AI that answers when the test says so, and rejects when the question is aborted. */
function slowAi() {
  const signals: AbortSignal[] = []
  const askAi = vi.fn(
    ({ signal }: AiQuestion) =>
      new Promise<string>((_resolve, reject) => {
        signals.push(signal!)
        signal!.addEventListener('abort', () => reject(new Error('abgebrochen')))
      }),
  )
  return { askAi, signals }
}

const ask = () => screen.getByRole('button', { name: 'Vorschläge holen' })

describe('suggestion page', () => {
  it('asks only after a press, with the excluded words and no person', async () => {
    server()
    const askAi = vi.fn<(question: AiQuestion) => Promise<string>>(async () => REPLY)
    const user = userEvent.setup()
    render(<SuggestPage apiBase="" askAi={askAi} />)

    await screen.findByRole('button', { name: 'Vorschläge holen' })
    expect(screen.getByText('25.12.2026 · Wohnung A')).toBeTruthy()
    expect(askAi).not.toHaveBeenCalled()
    await user.click(ask())

    expect(await screen.findByRole('heading', { name: 'Linsensuppe' })).toBeTruthy()
    const { prompt } = askAi.mock.calls[0][0]
    expect(prompt).toContain('Excluded ingredients: Fleisch')
    expect(prompt).toContain('Count: 3')
    expect(prompt).toContain('Meal type: Mittagessen')
    expect(prompt).not.toContain('p1')
  })

  it('saves a suggestion and links to it with the day', async () => {
    const calls = server()
    const user = userEvent.setup()
    render(<SuggestPage apiBase="" askAi={async () => REPLY} />)

    await user.click(await screen.findByRole('button', { name: 'Vorschläge holen' }))
    const save = await screen.findByRole('button', { name: 'In Rezepte speichern' })
    await user.click(save)

    const link = await screen.findByRole('link', { name: 'Gespeichertes Rezept öffnen' })
    expect(link.getAttribute('href')).toBe('rezept?id=neu&date=2026-12-25&flatId=f1&mealType=lunch')
    expect(document.activeElement).toBe(save)
    await user.click(save)
    const posts = calls.filter((call) => call.method === 'POST')
    expect(posts).toHaveLength(1)
    expect(posts[0].body).toMatchObject({ title: 'Linsensuppe', sourceType: 'aiGenerated' })
  })

  it('shows an unusable reply and the message of a failed question', async () => {
    server()
    const askAi = vi.fn(async () => 'geheim')
    const user = userEvent.setup()
    render(<SuggestPage apiBase="" askAi={askAi} />)

    await user.click(await screen.findByRole('button', { name: 'Vorschläge holen' }))
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Die KI-Antwort war nicht verwertbar. Bitte erneut versuchen.',
    )
    askAi.mockRejectedValueOnce(new Error('Die KI ist nicht erreichbar.'))
    await user.click(ask())
    expect((await screen.findByText('Die KI ist nicht erreichbar.')).getAttribute('role')).toBe('alert')
  })

  it('aborts on „Abbrechen" without an error', async () => {
    server()
    const { askAi, signals } = slowAi()
    const user = userEvent.setup()
    render(<SuggestPage apiBase="" askAi={askAi} />)

    await user.click(await screen.findByRole('button', { name: 'Vorschläge holen' }))
    const running = screen.getByRole('button', { name: 'Suche läuft …' })
    await user.click(running)
    expect(askAi).toHaveBeenCalledTimes(1)
    await user.click(screen.getByRole('button', { name: 'Abbrechen' }))

    expect(signals[0].aborted).toBe(true)
    expect(document.activeElement).toBe(ask())
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Abbrechen' })).toBeNull()
  })

  it('aborts when the page is left', async () => {
    server()
    const { askAi, signals } = slowAi()
    const user = userEvent.setup()
    const page = render(<SuggestPage apiBase="" askAi={askAi} />)

    await user.click(await screen.findByRole('button', { name: 'Vorschläge holen' }))
    page.unmount()

    expect(signals[0].aborted).toBe(true)
  })

  it('needs a present person', async () => {
    server({ ...DAY, presentPersonIds: [] })
    render(<SuggestPage apiBase="" askAi={async () => REPLY} />)

    expect(
      await screen.findByText(
        'Keine Anwesenheit für diesen Tag und diese Wohnung. Vorschläge brauchen mindestens eine anwesende Person.',
      ),
    ).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Vorschläge holen' })).toBeNull()
  })

  it('says that there is no AI and offers no button', async () => {
    server()
    render(<SuggestPage apiBase="" />)

    expect(
      await screen.findByText(
        'Vorschläge gibt es nur, wenn der Planer in OrgMe läuft und dort eine KI eingestellt ist.',
      ),
    ).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Vorschläge holen' })).toBeNull()
  })
})
