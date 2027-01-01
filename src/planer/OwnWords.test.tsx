// @vitest-environment happy-dom
// id: ADR-2026-12-25-qth
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { OwnWord } from '../../shared/types'
import { LanguageProvider } from '../language'
import { fakeServer, type Answer, type Call } from './fakeServer.test.helper'
import { ProfilesPage } from './ProfilesPage'
import { job, LOCAL_AI, noAi } from './testData.test.helper'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

/** A server that keeps the own words, as the real one does. */
function server(unknown: string[], { own = [] as OwnWord[], ai = LOCAL_AI, suggested = [] as OwnWord[] } = {}) {
  let words = own
  const nameOf = ({ url }: Call) => decodeURIComponent(url.split('/').at(-1) ?? '')
  const writes: Record<string, Answer> = Object.fromEntries(
    [...unknown, ...own.map(({ name }) => name), 'Neuling'].flatMap((name) => [
      [
        `PUT /api/planer/words/${encodeURIComponent(name)}`,
        (call: Call): OwnWord => {
          const word = { name: nameOf(call), ...(call.body as { categories: OwnWord['categories'] }) }
          words = [...words.filter((other) => other.name !== word.name), word]
          return word
        },
      ],
      [
        `DELETE /api/planer/words/${encodeURIComponent(name)}`,
        (call: Call): null => {
          words = words.filter((other) => other.name !== nameOf(call))
          return null
        },
      ],
    ]),
  )
  return fakeServer({
    'GET /api/planer/profiles': [],
    'GET /api/planer/persons': [],
    'GET /api/planer/words': () => ({
      own: words,
      unknown: unknown.filter((name) => !words.some((word) => word.name === name)),
    }),
    'GET /api/planer/ai': ai,
    'POST /api/planer/word-questions': { id: 'j1' },
    'GET /jobs/j1': job('done', { result: { words: suggested } }),
    ...writes,
  })
}

const writesOf = (calls: Call[]) => calls.filter(({ method }) => method === 'PUT' || method === 'DELETE')

describe('own words', () => {
  it('asks the AI on a click, and stores a suggestion only after a second click', async () => {
    const calls = server(['Brimse', 'Zorbel'], { suggested: [{ name: 'Brimse', categories: ['dairy'] }] })
    const user = userEvent.setup()
    render(<ProfilesPage apiBase="" />)
    const ask = await screen.findByRole('button', { name: 'KI nach Gruppen fragen' })
    expect(screen.getByText(/localhost:11434/)).toBeTruthy()
    await user.click(ask)
    expect(await screen.findByText('Die KI schlägt für 1 von 2 Zutaten Gruppen vor.')).toBeTruthy()
    const accept = await screen.findByRole('button', { name: 'Vorschlag für Brimse übernehmen' })
    expect(calls.find(({ method }) => method === 'POST')?.body).toEqual({
      names: ['Brimse', 'Zorbel'],
      aiHost: 'localhost:11434',
    })
    expect(writesOf(calls)).toEqual([])
    expect(screen.queryByRole('button', { name: 'Vorschlag für Zorbel übernehmen' })).toBeNull()

    await user.click(accept)
    await screen.findByRole('button', { name: 'Brimse bearbeiten' })
    expect(writesOf(calls)).toEqual([
      { method: 'PUT', url: '/api/planer/words/Brimse', body: { categories: ['dairy'] } },
    ])
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('group', { name: 'Eigene Zutaten' })))
  })

  it('lets the person choose the groups without an AI', async () => {
    const calls = server(['Brimse'], { ai: noAi('not-set-up') })
    const user = userEvent.setup()
    render(<ProfilesPage apiBase="" />)
    await user.click(await screen.findByRole('button', { name: 'Gruppen für Brimse wählen' }))
    expect(screen.queryByRole('button', { name: 'KI nach Gruppen fragen' })).toBeNull()
    const save = screen.getByRole<HTMLButtonElement>('button', { name: 'Übernehmen' })
    expect(save.disabled).toBe(true)
    await user.click(screen.getByRole('checkbox', { name: 'Milchprodukte' }))
    await user.click(save)
    await screen.findByText('Die Wortliste kennt jede Zutat deiner Rezepte.')
    expect(writesOf(calls)[0].body).toEqual({ categories: ['dairy'] })
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('group', { name: 'Eigene Zutaten' })))
  })

  it('adds a typed name, and deletes a word after a question', async () => {
    const calls = server([], { own: [{ name: 'Zorbel', categories: ['fish'] }] })
    const user = userEvent.setup()
    const confirm = vi.fn(() => false)
    vi.stubGlobal('confirm', confirm)
    render(<ProfilesPage apiBase="" />)
    await user.click(await screen.findByRole('button', { name: 'Zutat hinzufügen' }))
    const dialog = within(screen.getByRole('dialog'))
    await user.type(dialog.getByLabelText('Zutat'), ' Neuling ')
    await user.click(dialog.getByRole('checkbox', { name: 'Obst' }))
    await user.click(dialog.getByRole('button', { name: 'Übernehmen' }))
    await screen.findByRole('button', { name: 'Neuling bearbeiten' })

    const remove = screen.getByRole('button', { name: 'Zorbel löschen' })
    await user.click(remove)
    expect(writesOf(calls)).toHaveLength(1)
    confirm.mockReturnValue(true)
    await user.click(remove)
    await waitFor(() => expect(screen.queryByText('Zorbel')).toBeNull())
    expect(writesOf(calls).at(-1)).toMatchObject({ method: 'DELETE', url: '/api/planer/words/Zorbel' })
  })

  it('stores each changed group of a word at once, but never none', async () => {
    const calls = server([], { own: [{ name: 'Brimse', categories: ['dairy'] }] })
    const user = userEvent.setup()
    render(<ProfilesPage apiBase="" />)

    await user.click(await screen.findByRole('button', { name: 'Brimse bearbeiten' }))
    const dialog = within(screen.getByRole('dialog'))
    await user.click(dialog.getByRole('checkbox', { checked: true }))
    expect(dialog.getByRole('alert').textContent).toBe('Wähle mindestens eine Gruppe.')
    await user.click(dialog.getByRole('checkbox', { name: 'Fisch' }))
    await user.click(dialog.getByRole('button', { name: 'Fertig' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(writesOf(calls).map((call) => call.body)).toEqual([{ categories: ['fish'] }])
  })

  it('shows and asks for the first 40 names, in English too', async () => {
    const calls = server(Array.from({ length: 42 }, (_, n) => `Name ${n}`))
    const user = userEvent.setup()
    render(
      <LanguageProvider value="en">
        <ProfilesPage apiBase="" />
      </LanguageProvider>,
    )
    await screen.findByText(/^And 2 more/)
    await user.click(await screen.findByRole('button', { name: 'Ask the AI for groups' }))
    const body = calls.find(({ method }) => method === 'POST')?.body as { names: string[] }
    expect(body.names).toHaveLength(40)
    expect(await screen.findByText('The AI knows none of these ingredients.')).toBeTruthy()
  })
})
