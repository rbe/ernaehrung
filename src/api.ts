import { normalizeDiary, type Tagebuch } from './model'

export type DiaryFile = {
  path: string
  revision: string
  data: Tagebuch
}

export class ConflictError extends Error {
  constructor() {
    super('conflict')
  }
}

/** The URL of the diary route under apiBase, the start of the URL of the diary API. */
export function diaryUrl(apiBase: string): string {
  return `${apiBase.replace(/\/+$/, '')}/api/tagebuch`
}

export async function loadDiary(apiBase: string): Promise<DiaryFile> {
  const response = await fetch(diaryUrl(apiBase), { cache: 'no-store' })
  if (!response.ok) throw new Error('load-failed')
  const body = (await response.json()) as { path: string; revision: string; data: unknown }
  return { path: body.path, revision: body.revision, data: normalizeDiary(body.data) }
}

/** Writes the whole diary. Rejects with ConflictError when the file changed since `revision`. */
export async function saveDiary(apiBase: string, data: Tagebuch, revision: string): Promise<string> {
  const response = await fetch(diaryUrl(apiBase), {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ data, revision }),
  })
  if (response.status === 409) throw new ConflictError()
  if (!response.ok) throw new Error('save-failed')
  const body = (await response.json()) as { revision: string }
  return body.revision
}
