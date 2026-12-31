// @vitest-environment happy-dom
// id: ADR-0010
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { OPTS, type Tagebuch } from './model'
import { DiaryPage } from './ui'

let sent: Tagebuch[]
let loads: number

beforeEach(() => {
  sent = []
  loads = 0
  vi.stubGlobal('scrollTo', vi.fn())
  vi.stubGlobal('fetch', async (_url: string, init?: RequestInit) => {
    if (init?.method !== 'PUT') {
      loads += 1
      return Response.json({ path: 'x', revision: '1', data: { eintraege: [], tage: {} } })
    }
    sent.push((JSON.parse(String(init.body)) as { data: Tagebuch }).data)
    return Response.json({ revision: '2' })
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
  await user.click(screen.getByRole('button', { name: 'Save meal' }))

  await vi.waitFor(() => expect(sent).toHaveLength(1))
  const [entry] = sent[0].eintraege
  expect(entry).toMatchObject({ portion: 'sehr groß', ort: 'Zuhause', marker: ['zwiebel'] })
  expect(OPTS.mahlzeit).toContain(entry.mahlzeit)
  expect(await screen.findByText('Saved')).toBeTruthy()
})

it('keeps the typed text and loads nothing again when the language changes', async () => {
  const user = userEvent.setup()
  const { container, rerender } = render(<DiaryPage apiBase="" language="de" />)
  await screen.findByRole('button', { name: 'Mahlzeit speichern' })
  await user.click(screen.getByRole('button', { name: 'Mahlzeit speichern' }))
  expect(screen.getByText('Trag ein, was du gegessen hast, oder tippe die Zutaten an.')).toBeTruthy()
  await user.type(container.querySelector('#f-essen')!, 'Suppe')

  rerender(<DiaryPage apiBase="" language="en" />)

  expect(screen.getByRole('button', { name: 'Save meal' })).toBeTruthy()
  expect(screen.getByText('Enter what you ate, or tap the ingredients.')).toBeTruthy()
  expect(container.querySelector<HTMLTextAreaElement>('#f-essen')!.value).toBe('Suppe')
  expect(loads).toBe(1)
})
