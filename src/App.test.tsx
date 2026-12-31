// @vitest-environment happy-dom
// id: ADR-0010
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { App } from './App'

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn())
  vi.stubGlobal('fetch', async () => Response.json({ path: 'x', revision: '1', data: { eintraege: [], tage: {} } }))
  localStorage.setItem('ernaehrung.language', 'de')
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  localStorage.clear()
})

it('switches the language of the own application and stores it', async () => {
  const user = userEvent.setup()
  render(<App />)
  expect(document.title).toBe('Verträglichkeitstagebuch')

  await user.click(screen.getByRole('button', { name: 'English' }))

  expect(screen.getByRole('link', { name: 'Week plan' }).getAttribute('href')).toBe('/woche')
  expect(screen.getByRole('heading', { name: 'Food tolerance diary' })).toBeTruthy()
  expect(document.title).toBe('Food tolerance diary')
  expect(document.documentElement.lang).toBe('en')
  expect(localStorage.getItem('ernaehrung.language')).toBe('en')
})
