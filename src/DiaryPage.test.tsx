// @vitest-environment happy-dom
// id: ADR-2026-12-29-fvt, ADR-2027-01-01-x5z
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DiaryPage } from './DiaryPage'
import { blankDay, blankMeal, today, type Eintrag, type Tag, type Tagebuch } from './model'

let diary: Tagebuch
let writes: { method: string; url: string; body: Record<string, unknown> | undefined }[]
let fails: boolean
let failsToLoad: boolean
/** How long each answer takes. */
let delay: number
/** The server stores the next write, and its answer gets lost. */
let losesAnswer: boolean

/** The routes for one record: a write changes only the fields that it names. */
function answer(method: string, url: string, body: Record<string, unknown> = {}): Response {
  const [kind, key = ''] = url.split('/').slice(3)
  if (method === 'GET' && failsToLoad) return Response.json({}, { status: 500 })
  if (method === 'GET') return Response.json({ path: 'x', revision: '1', data: diary })
  if (fails) return Response.json({ error: 'kaputt' }, { status: 500 })
  if (kind === 'tage') {
    const day = { ...(diary.tage[key] ?? blankDay(key)), ...body } as Tag
    diary = { ...diary, tage: { ...diary.tage, [key]: day } }
    return Response.json({ datum: key })
  }
  if (method === 'POST') {
    const meal = { ...blankMeal(), ...body, id: `m${diary.eintraege.length + 1}` } as Eintrag
    diary = { ...diary, eintraege: [...diary.eintraege, meal] }
    return Response.json({ id: meal.id, datum: meal.datum }, { status: 201 })
  }
  if (method === 'DELETE') {
    diary = { ...diary, eintraege: diary.eintraege.filter((meal) => meal.id !== key) }
    return new Response(null, { status: 204 })
  }
  const eintraege = diary.eintraege.map((meal) => (meal.id === key ? ({ ...meal, ...body } as Eintrag) : meal))
  diary = { ...diary, eintraege }
  return Response.json({ id: key, datum: today() })
}

beforeEach(() => {
  diary = { eintraege: [], tage: {} }
  writes = []
  fails = false
  failsToLoad = false
  delay = 0
  losesAnswer = false
  vi.stubGlobal('scrollTo', vi.fn())
  vi.stubGlobal('fetch', async (url: string, { method = 'GET', body }: RequestInit = {}) => {
    const sent = body ? (JSON.parse(String(body)) as Record<string, unknown>) : undefined
    if (method !== 'GET') writes.push({ method, url, body: sent })
    if (delay) await new Promise((resolve) => setTimeout(resolve, delay))
    const response = answer(method, url, sent)
    if (method === 'GET' || !losesAnswer) return response
    losesAnswer = false
    throw new TypeError('lost')
  })
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  window.location.hash = ''
})

const field = (container: HTMLElement, selector: string) =>
  waitFor(() => {
    const found = container.querySelector(selector)
    if (!found) throw new Error(`${selector} is not on the page`)
    return found
  })
const stored = () => screen.findByText('Gespeichert.')

describe('the form of a day', () => {
  it('keeps the day that the assistant changed while the form is open', async () => {
    const user = userEvent.setup()
    const { container } = render(<DiaryPage apiBase="" />)
    await user.click(await screen.findByText('Tag (Stuhlgang, Schlaf, Stress)'))
    diary = { ...diary, tage: { [today()]: { ...blankDay(today()), stuhl: '4' } } }
    await user.type(container.querySelector('#d-notiz')!, 'getippt')

    await stored()
    expect(writes).toEqual([{ method: 'PUT', url: `/api/tagebuch/tage/${today()}`, body: { notiz: 'getippt' } }])
    expect(diary.tage[today()]).toMatchObject({ stuhl: '4', notiz: 'getippt' })
    await waitFor(() => expect(screen.getByRole('button', { name: '4' }).getAttribute('aria-pressed')).toBe('true'))
  })
})

describe('the form of a meal', () => {
  it('stores a new meal one time, and then only what changes', async () => {
    const user = userEvent.setup()
    const { container } = render(<DiaryPage apiBase="" />)
    await user.type(await field(container, '#f-notiz'), 'Notiz')
    expect(screen.getByText(/Gespeichert wird, sobald/)).toBeTruthy()
    await user.type(container.querySelector('#f-essen')!, 'Suppe ')
    await stored()
    expect(container.querySelector<HTMLTextAreaElement>('#f-essen')!.value).toBe('Suppe ')
    await user.type(container.querySelector('#f-essen')!, 'mit Brot')
    await user.tab()

    await waitFor(() => expect(writes).toHaveLength(2))
    expect(writes[0]).toMatchObject({ method: 'POST', body: { essen: 'Suppe', notiz: 'Notiz' } })
    expect(writes[1]).toEqual({ method: 'PUT', url: '/api/tagebuch/mahlzeiten/m1', body: { essen: 'Suppe mit Brot' } })
    expect(diary.eintraege).toHaveLength(1)
  })

  it('is blank again after the person went to the history', async () => {
    const user = userEvent.setup()
    const { container } = render(<DiaryPage apiBase="" />)
    await user.type(await field(container, '#f-essen'), 'Suppe')
    await user.click(screen.getByRole('button', { name: 'Fertig' }))
    expect(await screen.findByText('Suppe')).toBeTruthy()
    await user.click(screen.getByRole('tab', { name: 'Eintragen' }))
    expect(container.querySelector<HTMLTextAreaElement>('#f-essen')!.value).toBe('')
    expect(diary.eintraege).toHaveLength(1)
  })

  it('keeps the meal that the assistant changed meanwhile', async () => {
    const user = userEvent.setup()
    const meal = { ...blankMeal(), id: 'a', datum: today(), essen: 'Suppe' }
    diary = { ...diary, eintraege: [meal] }
    window.location.hash = '#verlauf'
    const { container } = render(<DiaryPage apiBase="" />)
    await user.click(await screen.findByRole('button', { name: 'Bearbeiten' }))
    diary = { ...diary, eintraege: [{ ...meal, essen: 'Linsensuppe' }] }
    await user.type(container.querySelector('#f-notiz')!, 'getippt')

    await stored()
    expect(diary.eintraege[0]).toMatchObject({ essen: 'Linsensuppe', notiz: 'getippt' })
    await waitFor(() => expect(container.querySelector<HTMLTextAreaElement>('#f-essen')!.value).toBe('Linsensuppe'))
  })

  it('keeps the text when a write fails, and tries again', async () => {
    fails = true
    const user = userEvent.setup()
    const { container } = render(<DiaryPage apiBase="" />)
    await user.type(await field(container, '#f-essen'), 'Suppe')
    await user.tab()
    expect((await screen.findByRole('alert')).textContent).toBe('kaputt')
    fails = false
    await user.click(screen.getByRole('button', { name: 'Noch einmal speichern' }))
    await stored()
    expect(diary.eintraege).toMatchObject([{ essen: 'Suppe' }])
  })
})

describe('what the person types is not lost', () => {
  const type = async (user: ReturnType<typeof userEvent.setup>, field: Element, keys: string) => {
    for (const key of keys) {
      await user.type(field, key)
      await new Promise((resolve) => setTimeout(resolve, 60))
    }
  }

  it.each([
    ['meal', '#f-essen', () => diary.eintraege.map((meal) => meal.essen)],
    ['day', '#d-notiz', () => Object.values(diary.tage).map((day) => day.notiz)],
  ])('while slow writes of a %s run', async (kind, selector, texts) => {
    const user = userEvent.setup()
    const { container } = render(<DiaryPage apiBase="" />)
    if (kind === 'day') await user.click(await screen.findByText('Tag (Stuhlgang, Schlaf, Stress)'))
    const input = (await field(container, selector)) as HTMLTextAreaElement
    delay = 50
    await type(user, input, 'ab')
    await waitFor(() => expect(writes).toHaveLength(1), { timeout: 2000 })
    await type(user, input, 'cdefghij')

    await stored()
    expect(input.value).toBe('abcdefghij')
    expect(texts()).toEqual(['abcdefghij'])
  })

  it('when the meal cannot be stored yet and the person wants to go', async () => {
    const user = userEvent.setup()
    const { container } = render(<DiaryPage apiBase="" />)
    await user.type(await field(container, '#f-notiz'), 'Notiz')
    await user.click(screen.getByRole('button', { name: 'Fertig' }))
    await user.click(screen.getByRole('tab', { name: 'Verlauf' }))
    await user.click(screen.getByText('Tag (Stuhlgang, Schlaf, Stress)'))
    expect(container.querySelector<HTMLTextAreaElement>('#f-notiz')!.value).toBe('Notiz')

    await user.click(screen.getByRole('button', { name: 'Ohne Speichern schließen' }))
    expect(container.querySelector('#f-notiz')).toBeNull()
    expect(writes).toEqual([])
  })

  it('when a day cannot be stored, until the person discards it', async () => {
    const user = userEvent.setup()
    const { container } = render(<DiaryPage apiBase="" />)
    await user.click(await screen.findByText('Tag (Stuhlgang, Schlaf, Stress)'))
    fails = true
    const note = (await field(container, '#d-notiz')) as HTMLTextAreaElement
    await user.type(note, 'x')
    await user.click(screen.getByRole('tab', { name: 'Verlauf' }))
    expect((await screen.findByRole('alert')).textContent).toBe('kaputt')
    expect(note.value).toBe('x')
    await user.click(screen.getByRole('button', { name: 'Änderungen verwerfen' }))
    expect(note.value).toBe('')
    await user.click(screen.getByRole('tab', { name: 'Verlauf' }))
    await waitFor(() => expect(container.querySelector('#d-notiz')).toBeNull())
  })
})

it('stores a new meal one time when the answer to the first try gets lost', async () => {
  const user = userEvent.setup()
  losesAnswer = true
  const { container } = render(<DiaryPage apiBase="" />)
  await user.type(await field(container, '#f-essen'), 'Suppe')
  await user.tab()
  expect((await screen.findByRole('alert')).textContent).toBe('Der Server antwortet nicht.')
  await user.click(screen.getByRole('button', { name: 'Noch einmal speichern' }))
  await stored()
  expect(diary.eintraege).toMatchObject([{ essen: 'Suppe' }])
})

it('does not take the next new meal for one whose answer got lost', async () => {
  const user = userEvent.setup()
  losesAnswer = true
  const { container } = render(<DiaryPage apiBase="" />)
  await user.type(await field(container, '#f-essen'), 'Suppe')
  await user.tab()
  await user.click(await screen.findByRole('button', { name: 'Ohne Speichern schließen' }))
  await user.click(screen.getByRole('tab', { name: 'Eintragen' }))
  await user.type(await field(container, '#f-essen'), 'Brot')
  await stored()
  expect(diary.eintraege.map((meal) => meal.essen)).toEqual(['Suppe', 'Brot'])
})

it('keeps the fields of a day while its date is empty', async () => {
  const user = userEvent.setup()
  const { container } = render(<DiaryPage apiBase="" />)
  await user.click(await screen.findByText('Tag (Stuhlgang, Schlaf, Stress)'))
  fails = true
  const note = (await field(container, '#d-notiz')) as HTMLTextAreaElement
  await user.type(note, 'x')
  await user.clear(container.querySelector('#d-datum')!)
  expect(screen.getByText('Bitte ein Datum wählen.')).toBeTruthy()
  expect(note.isConnected).toBe(true)
  expect(note.value).toBe('x')
})

it('keeps what is stored when only the reload after a write fails', async () => {
  const user = userEvent.setup()
  const { container } = render(<DiaryPage apiBase="" />)
  const food = (await field(container, '#f-essen')) as HTMLTextAreaElement
  failsToLoad = true
  await user.type(food, 'Suppe')
  await stored()
  await user.type(container.querySelector('#f-notiz')!, 'n')
  await waitFor(() => expect(diary.eintraege).toMatchObject([{ essen: 'Suppe', notiz: 'n' }]), { timeout: 2000 })
  expect(food.value).toBe('Suppe')
})

it('removes one meal from the history', async () => {
  const user = userEvent.setup()
  const meal = { ...blankMeal(), datum: today() }
  diary = {
    ...diary,
    eintraege: [
      { ...meal, id: 'a', essen: 'Suppe' },
      { ...meal, id: 'b', essen: 'Brot' },
    ],
  }
  window.location.hash = '#verlauf'
  render(<DiaryPage apiBase="" />)
  const remove = (await screen.findAllByRole('button', { name: 'Löschen' }))[0]
  await user.click(remove)
  await user.click(remove)
  await waitFor(() => expect(writes).toHaveLength(1))
  expect(writes[0].method).toBe('DELETE')
  expect(diary.eintraege).toHaveLength(1)
})
