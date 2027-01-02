// @vitest-environment happy-dom
// id: ADR-0003
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadDiary } from './api'
import { SignedOutNotice, SignOutLink } from './Login'

const ADDRESS = 'https://localhost:8453'

let root: Root
let page: HTMLElement

async function open(withService: boolean) {
  document.head.innerHTML = withService ? `<meta name="login-service" content="${ADDRESS}">` : ''
  page = document.body.appendChild(document.createElement('div'))
  root = createRoot(page)
  await act(async () =>
    root.render(
      <>
        <SignOutLink language="de" />
        <SignedOutNotice language="en" />
      </>,
    ),
  )
}

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json({ error: 'unauthorized' }, { status: 401 })),
  )
})

afterEach(async () => {
  await act(async () => root.unmount())
  page.remove()
  vi.unstubAllGlobals()
})

const askSignedOut = () => act(async () => expect(loadDiary('')).rejects.toThrow('unauthorized'))

describe('the page with a login service', () => {
  it('links to the sign-out', async () => {
    await open(true)
    const link = page.querySelector('a')
    expect([link?.textContent, link?.getAttribute('href')]).toEqual(['Abmelden', ADDRESS])
  })

  it('offers a sign-in in a new tab when the sign-in ended', async () => {
    await open(true)
    expect(page.querySelector('[role=alert]')).toBeNull()
    await askSignedOut()
    const link = page.querySelector<HTMLAnchorElement>('[role=alert] a')
    expect([link?.getAttribute('href'), link?.target]).toEqual(['/login', '_blank'])
    link?.addEventListener('click', (event) => event.preventDefault())
    await act(async () => link?.click())
    expect(page.querySelector('[role=alert]')).toBeNull()
  })

  it('shows nothing without the service', async () => {
    await open(false)
    await askSignedOut()
    expect(page.textContent).toBe('')
  })
})
