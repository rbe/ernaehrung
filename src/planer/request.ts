/** A failed call. The message is German and can be shown as it is. */
export class ApiProblem extends Error {
  readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiProblem'
    this.status = status
  }
}

const NO_ANSWER = 'Der Server antwortet nicht.'

async function problemOf(response: Response): Promise<ApiProblem> {
  const body: unknown = await response.json().catch(() => null)
  const text = (body as { error?: unknown } | null)?.error
  const message = typeof text === 'string' && text ? text : `Der Server meldet den Fehler ${response.status}.`
  return new ApiProblem(message, response.status)
}

async function send(url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, init)
  } catch {
    throw new ApiProblem(NO_ANSWER, 0)
  }
}

/** One call of the server. A failure rejects with an ApiProblem. */
export async function call<T>(method: string, url: string, body?: unknown): Promise<T> {
  const init: RequestInit = { method, cache: 'no-store' }
  if (body !== undefined) {
    init.headers = { 'content-type': 'application/json' }
    init.body = JSON.stringify(body)
  }
  const response = await send(url, init)
  if (!response.ok) throw await problemOf(response)
  if (response.status === 204) return undefined as T
  return (await response.json()) as T
}

/** One part of a path. */
export const part = encodeURIComponent
