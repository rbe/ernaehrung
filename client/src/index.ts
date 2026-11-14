import {
  ContractError as SchemaContractError,
  validateRequest,
  validateResponse,
} from '../../shared/validate.mjs'
import type {
  ErrorBody,
  GetTagebuchResponse,
  PutTagebuchRequest,
  PutTagebuchResponse,
  Tagebuch,
} from '../../shared/types.ts'

export type { ErrorBody, GetTagebuchResponse, PutTagebuchRequest, PutTagebuchResponse, Tagebuch }

export class ContractError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ContractError'
  }
}

export class ConflictError extends Error {
  readonly status = 409
  constructor() {
    super('conflict')
    this.name = 'ConflictError'
  }
}

export type TagebuchClientOptions = {
  baseUrl: string
  fetch?: typeof fetch
}

export type TagebuchClient = {
  getTagebuch: () => Promise<GetTagebuchResponse>
  putTagebuch: (body: PutTagebuchRequest) => Promise<PutTagebuchResponse>
}

function schemaError(error: unknown): never {
  if (error instanceof SchemaContractError) throw new ContractError(error.message)
  throw error
}

async function readJson(response: Response): Promise<unknown> {
  const text = await response.text()
  try {
    return JSON.parse(text) as unknown
  } catch {
    throw new ContractError('response is not JSON')
  }
}

function errorText(body: unknown, fallback: string): string {
  if (body && typeof body === 'object' && 'error' in body && typeof body.error === 'string' && body.error) {
    return body.error
  }
  return fallback
}

export function createClient(options: TagebuchClientOptions): TagebuchClient {
  const base = options.baseUrl.replace(/\/$/, '')
  const fetchImpl = options.fetch ?? globalThis.fetch.bind(globalThis)
  const url = `${base}/api/tagebuch`

  return {
    async getTagebuch() {
      const response = await fetchImpl(url, {
        method: 'GET',
        headers: { accept: 'application/json' },
        cache: 'no-store',
      })
      const body = await readJson(response)
      try {
        validateResponse('GET', response.status, body)
      } catch (error) {
        schemaError(error)
      }
      if (!response.ok) throw new Error(errorText(body, 'load-failed'))
      return body as GetTagebuchResponse
    },

    async putTagebuch(request) {
      try {
        validateRequest('PUT', request)
      } catch (error) {
        schemaError(error)
      }
      const response = await fetchImpl(url, {
        method: 'PUT',
        headers: { accept: 'application/json', 'content-type': 'application/json' },
        body: JSON.stringify(request),
      })
      const body = await readJson(response)
      try {
        validateResponse('PUT', response.status, body)
      } catch (error) {
        schemaError(error)
      }
      if (response.status === 409) throw new ConflictError()
      if (!response.ok) throw new Error(errorText(body, 'save-failed'))
      return body as PutTagebuchResponse
    },
  }
}
