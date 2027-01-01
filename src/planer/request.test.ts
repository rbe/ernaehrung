// id: ADR-2027-01-01-x5z
import { afterEach, expect, it, vi } from 'vitest'
import { call } from './request'

afterEach(() => vi.unstubAllGlobals())

function sent() {
  const requests: RequestInit[] = []
  vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
    requests.push(init)
    return Response.json({})
  })
  return () => requests
}

it('lets a write go on when the page goes, unless it is too large for that', async () => {
  const requests = sent()
  await call('PUT', '/x', { text: 'a' })
  await call('PUT', '/x', { text: 'a'.repeat(20_000) })
  await call('GET', '/x')
  expect(requests().map((init) => init.keepalive)).toEqual([true, false, undefined])
})

it('gives up a write that gets no answer, so that the person can go on', async () => {
  const requests = sent()
  await call('PUT', '/x', {})
  await call('GET', '/x')
  expect(requests().map((init) => init.signal instanceof AbortSignal)).toEqual([true, false])
})
