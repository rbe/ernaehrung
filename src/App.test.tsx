// @vitest-environment happy-dom
// id: ADR-0010
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { App } from './App'

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn())
  vi.stubGlobal('fetch', async () => Response.json({ path: 'x', revision: '1', data: { eintraege: [], tage: {} } }))
  localStorage.setItem('foodie.language', 'de')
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
  expect(localStorage.getItem('foodie.language')).toBe('en')
})

// id: ADR-0003
it('says that the sign-in ended and offers a new one', async () => {
  document.head.innerHTML = '<meta name="login-service" content="https://localhost:8453">'
  vi.stubGlobal('fetch', async () => Response.json({ error: 'unauthorized' }, { status: 401 }))
  render(<App />)
  const links = await screen.findAllByRole('link', { name: 'In einem neuen Tab anmelden' })
  expect(links.map((link) => link.getAttribute('href'))).toContain('/login')
  expect(screen.getByText(/Du bist nicht angemeldet/)).toBeTruthy()
  document.head.innerHTML = ''
})

it('names the login service when it is silent', async () => {
  vi.stubGlobal('fetch', async () => Response.json({ error: 'login-service-silent' }, { status: 503 }))
  render(<App />)
  expect(await screen.findByText(/Der Anmeldedienst antwortet nicht/)).toBeTruthy()
})
