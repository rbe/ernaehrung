// @vitest-environment happy-dom
// id: ADR-2026-12-29-fvt
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { DiaryPage } from './DiaryPage'
import { blankDay, blankMeal, today, type Tagebuch } from './model'

let revision: number
let diary: Tagebuch

/** The diary file, as another program and the page see it. */
function change(next: Partial<Tagebuch>) {
  diary = { ...diary, ...next }
  revision += 1
}

beforeEach(() => {
  revision = 1
  diary = { eintraege: [], tage: {} }
  vi.stubGlobal('scrollTo', vi.fn())
  vi.stubGlobal('fetch', async (_url: string, init?: RequestInit) => {
    if (init?.method !== 'PUT') return Response.json({ path: 'x', revision: String(revision), data: diary })
    const body = JSON.parse(String(init.body)) as { data: Tagebuch; revision: string }
    if (body.revision !== String(revision)) return Response.json({ error: 'conflict' }, { status: 409 })
    change(body.data)
    return Response.json({ revision: String(revision) })
  })
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  window.location.hash = ''
})

it('keeps the day that the assistant changed when the open form saves after a reload', async () => {
  const user = userEvent.setup()
  const { container } = render(<DiaryPage apiBase="" />)
  await user.click(await screen.findByText('Tag (Stuhlgang, Schlaf, Stress)'))
  await user.type(container.querySelector('#d-notiz')!, 'getippt')
  change({ tage: { [today()]: { ...blankDay(today()), stuhl: '4' } } })

  await user.click(screen.getByRole('button', { name: /speichern/i }))
  await user.click(await screen.findByRole('button', { name: 'Neu laden' }))
  await user.click(screen.getByRole('button', { name: /speichern/i }))

  await vi.waitFor(() => expect(diary.tage[today()]).toMatchObject({ stuhl: '4', notiz: 'getippt' }))
})

it('keeps the meal that the assistant changed while the form of the meal is open', async () => {
  const user = userEvent.setup()
  const meal = { ...blankMeal(), id: 'a', datum: today(), essen: 'Suppe' }
  change({ eintraege: [meal] })
  window.location.hash = '#verlauf'
  const { container } = render(<DiaryPage apiBase="" />)
  await user.click(await screen.findByRole('button', { name: /bearbeiten/i }))
  await user.type(container.querySelector('#f-notiz')!, 'getippt')
  change({ eintraege: [{ ...meal, essen: 'Linsensuppe' }] })

  await user.click(screen.getByRole('button', { name: /speichern/i }))
  await user.click(await screen.findByRole('button', { name: 'Neu laden' }))
  await user.click(screen.getByRole('button', { name: /speichern/i }))

  await vi.waitFor(() => expect(diary.eintraege[0]).toMatchObject({ essen: 'Linsensuppe', notiz: 'getippt' }))
})
