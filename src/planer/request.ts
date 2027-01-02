import { ask } from '../signedOut'

/** A failed call. problemText says it in the language of the page. */
export class ApiProblem extends Error {
  readonly status: number
  /** The message is the one that the server sent. */
  readonly fromServer: boolean

  constructor(message: string, status: number, fromServer = true) {
    super(message)
    this.name = 'ApiProblem'
    this.status = status
    this.fromServer = fromServer
  }
}

async function problemOf(response: Response): Promise<ApiProblem> {
  const body: unknown = await response.json().catch(() => null)
  const text = (body as { error?: unknown } | null)?.error
  if (typeof text === 'string' && text) return new ApiProblem(text, response.status)
  return new ApiProblem(`no message, status ${response.status}`, response.status, false)
}

async function send(url: string, init: RequestInit): Promise<Response> {
  try {
    return await ask(url, init)
  } catch {
    throw new ApiProblem('no answer', 0, false)
  }
}

// A browser refuses a larger body with keepalive. One character can need three bytes.
const MAX_KEEPALIVE_CHARS = 20_000

const MAX_WRITE_MS = 20_000

/** One call of the server. A failure rejects with an ApiProblem. */
export async function call<T>(method: string, url: string, body?: unknown): Promise<T> {
  const init: RequestInit = { method, cache: 'no-store' }
  if (body !== undefined) {
    init.headers = { 'content-type': 'application/json' }
    init.body = JSON.stringify(body)
  }
  // A write goes on when the person leaves the page.
  if (method !== 'GET') {
    init.keepalive = String(init.body ?? '').length <= MAX_KEEPALIVE_CHARS
    // A write that hangs counts as failed, so that the person can go on.
    init.signal = AbortSignal.timeout(MAX_WRITE_MS)
  }
  const response = await send(url, init)
  if (!response.ok) throw await problemOf(response)
  if (response.status === 204) return undefined as T
  return (await response.json()) as T
}

/** One part of a path. */
export const part = encodeURIComponent
