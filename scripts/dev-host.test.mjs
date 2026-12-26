// id: ADR-2026-12-25-qth
import { describe, expect, it, vi } from 'vitest'
import { refuseForeignHost } from './dev-host.mjs'

const ask = (host) => {
  const res = { setHeader: vi.fn(), end: vi.fn() }
  return { refused: refuseForeignHost({ headers: { host } }, res), res }
}

describe('the Host check of the dev server', () => {
  it.each(['localhost', 'localhost:5174', '127.0.0.1:5174', '[::1]:5174', 'LOCALHOST:5174'])('lets %s pass', (host) => {
    const { refused, res } = ask(host)
    expect(refused).toBe(false)
    expect(res.end).not.toHaveBeenCalled()
  })

  it.each([undefined, '', 'evil.example:5174', 'localhost.evil.example', '127.0.0.1.evil.example', '[::2]:5174'])(
    'answers 403 to %s',
    (host) => {
      const { refused, res } = ask(host)
      expect(refused).toBe(true)
      expect(res.statusCode).toBe(403)
      expect(res.end).toHaveBeenCalledWith('{"error":"forbidden"}')
    },
  )
})
