// @vitest-environment happy-dom
// id: ADR-0010
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { OPTS, type Eintrag } from './model'
import { DiaryPage } from './ui'

let sent: Eintrag[]
let loads: number

beforeEach(() => {
  sent = []
  loads = 0
  vi.stubGlobal('scrollTo', vi.fn())
  vi.stubGlobal('fetch', async (_url: string, init?: RequestInit) => {
    if (init?.method !== 'POST') {
      loads += 1
      return Response.json({ path: 'x', revision: '1', data: { eintraege: [], tage: {} } })
    }
    sent.push(JSON.parse(String(init.body)) as Eintrag)
    return Response.json({ id: 'm1', datum: '2026-12-31' }, { status: 201 })
  })
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  window.location.hash = ''
})

it('shows English texts and stores the German values', async () => {
  const user = userEvent.setup()
  render(<DiaryPage apiBase="" language="en" />)
  expect(await screen.findByRole('heading', { name: 'Food tolerance diary' })).toBeTruthy()

  // The meal is preset by the clock, so the test picks other fields.
  for (const name of ['very large', 'At home', 'Onion']) await user.click(screen.getByRole('button', { name }))
  await vi.waitFor(() => expect(sent).toHaveLength(1))
  const [entry] = sent
  expect(entry).toMatchObject({ portion: 'sehr groß', ort: 'Zuhause', marker: ['zwiebel'] })
  expect(OPTS.mahlzeit).toContain(entry.mahlzeit)
  expect(await screen.findByText('Saved.')).toBeTruthy()
})

it('keeps the typed text and loads nothing again when the language changes', async () => {
  const user = userEvent.setup()
  const { container, rerender } = render(<DiaryPage apiBase="" language="de" />)
  expect(await screen.findByText(/^Gespeichert wird, sobald/)).toBeTruthy()
  await user.type(container.querySelector('#f-notiz')!, 'Suppe')

  rerender(<DiaryPage apiBase="" language="en" />)

  expect(screen.getByRole('button', { name: 'Done' })).toBeTruthy()
  expect(screen.getByText(/^It is saved as soon as/)).toBeTruthy()
  expect(container.querySelector<HTMLTextAreaElement>('#f-notiz')!.value).toBe('Suppe')
  expect(loads).toBe(1)
})
