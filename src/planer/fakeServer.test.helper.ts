import { vi } from 'vitest'

export type Call = { method: string; url: string; body: unknown }

/** An answer: a value, null for 204, a Response, or a function of the call that gives one of these. */
export type Answer = unknown

/** An answer that a test holds back until it calls resolve. */
export function held() {
  let resolve: (value: unknown) => void = () => {}
  const answer = new Promise<unknown>((done) => (resolve = done))
  return { answer: () => answer, resolve }
}

export function failure(status: number, error: string) {
  return () => new Response(JSON.stringify({ error }), { status })
}

/**
 * Stubs global fetch. A key is 'METHOD /path' with or without the query. A call without a key answers 404,
 * so that a test notices a request that it did not expect.
 */
export function fakeServer(answers: Record<string, Answer>): Call[] {
  const calls: Call[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit = {}) => {
      const method = init.method ?? 'GET'
      const call = { method, url, body: typeof init.body === 'string' ? JSON.parse(init.body) : undefined }
      calls.push(call)
      const key = [`${method} ${url}`, `${method} ${url.split('?')[0]}`].find((candidate) => candidate in answers)
      if (!key) return failure(404, `no answer for ${method} ${url}`)()
      const answer = answers[key]
      const value = await (typeof answer === 'function' ? answer(call) : answer)
      if (value instanceof Response) return value
      if (value === null) return new Response(null, { status: 204 })
      return new Response(JSON.stringify(value), { status: 200 })
    }),
  )
  return calls
}
