import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { requestProblems, responseProblems } from '../shared/validate.mjs'

const MAX_BYTES = 5_000_000
export const HINWEIS = 'Lokale Tagebuchdaten. Nicht in git einchecken.'
const DATE = /^\d{4}-\d{2}-\d{2}$/

export function emptyDiary() {
  return { hinweis: HINWEIS, version: 1, eintraege: [], tage: {} }
}

// An input that the store refuses. Its message is the error code of the answer.
export class DiaryInputError extends Error {}

function isPlainObject(value) {
  return value != null && typeof value === 'object' && !Array.isArray(value)
}

// Checks the shape the UI writes. Field contents stay the UI's business,
// but ids, dates and the top-level layout must hold so a bad request cannot
// replace the diary with something the UI cannot read back.
export function validateDiary(data) {
  if (!isPlainObject(data)) throw new DiaryInputError('invalid-data')
  if (!Array.isArray(data.eintraege) || !isPlainObject(data.tage)) throw new DiaryInputError('invalid-data')
  const ids = new Set()
  for (const entry of data.eintraege) {
    if (!isPlainObject(entry)) throw new DiaryInputError('invalid-entry')
    if (typeof entry.id !== 'string' || !entry.id || entry.id.length > 200) throw new DiaryInputError('invalid-entry')
    if (ids.has(entry.id)) throw new DiaryInputError('duplicate-id')
    ids.add(entry.id)
    if (typeof entry.datum !== 'string' || !DATE.test(entry.datum)) throw new DiaryInputError('invalid-entry')
  }
  for (const [day, value] of Object.entries(data.tage)) {
    if (!DATE.test(day) || !isPlainObject(value)) throw new DiaryInputError('invalid-day')
  }
  return { ...data, hinweis: HINWEIS, version: 1 }
}

export function revisionOf(text) {
  return createHash('sha256').update(text).digest('hex').slice(0, 16)
}

export function createStore(file) {
  const ensure = () => {
    if (!fs.existsSync(file)) {
      fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 })
      fs.writeFileSync(file, `${JSON.stringify(emptyDiary(), null, 2)}\n`, { encoding: 'utf8', mode: 0o600 })
    }
  }
  return {
    file,
    read() {
      ensure()
      const text = fs.readFileSync(file, 'utf8')
      return { data: JSON.parse(text), revision: revisionOf(text) }
    },
    write(data, revision) {
      const valid = validateDiary(data)
      const text = `${JSON.stringify(valid, null, 2)}\n`
      if (Buffer.byteLength(text) > MAX_BYTES) throw new DiaryInputError('too-large')
      ensure()
      if (revision != null && revision !== revisionOf(fs.readFileSync(file, 'utf8'))) throw new Error('conflict')
      const tmp = `${file}.tmp`
      fs.writeFileSync(tmp, text, { encoding: 'utf8', mode: 0o600 })
      fs.renameSync(tmp, file)
      fs.chmodSync(file, 0o600)
      return revisionOf(text)
    },
  }
}

export const store = createStore(
  process.env.ERNAEHRUNG_FILE ? path.resolve(process.env.ERNAEHRUNG_FILE) : path.resolve('data/tagebuch.json'),
)

function emit(res, status, payload) {
  res.statusCode = status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.setHeader('cache-control', 'no-store')
  res.setHeader('x-content-type-options', 'nosniff')
  res.end(JSON.stringify(payload))
}

function send(res, method, code, body) {
  const problems = responseProblems(method, code, body)
  if (!problems) {
    emit(res, code, body)
    return
  }
  console.error(problems)
  const fallback = { error: 'read-failed' }
  const again = responseProblems(method, 500, fallback)
  if (again) throw new Error(again)
  emit(res, 500, fallback)
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > MAX_BYTES + 100_000) {
        reject(new Error('too-large'))
        req.destroy?.()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}

export function handleTagebuchApi(req, res, activeStore = store) {
  const method = req.method || ''
  if (method === 'GET') {
    try {
      const { data, revision } = activeStore.read()
      send(res, method, 200, { path: activeStore.file, revision, data })
    } catch {
      if (!res.writableEnded) send(res, method, 500, { error: 'read-failed' })
    }
    return
  }
  if (method === 'PUT') {
    readBody(req)
      .then((raw) => {
        let payload
        try {
          payload = JSON.parse(raw)
        } catch {
          send(res, method, 400, { error: 'invalid-json' })
          return
        }
        if (requestProblems(method, payload)) {
          send(res, method, 400, { error: 'invalid-data' })
          return
        }
        try {
          const revision = activeStore.write(payload.data, payload.revision)
          send(res, method, 200, { ok: true, revision })
        } catch (error) {
          if (error.message === 'conflict') send(res, method, 409, { error: 'conflict' })
          else if (error instanceof DiaryInputError) send(res, method, 400, { error: error.message })
          else {
            // The text of an fs error holds an absolute path, so only its code is logged.
            console.error(`Tagebuch: write failed (${error.code ?? error.name})`)
            send(res, method, 500, { error: 'write-failed' })
          }
        }
      })
      .catch(() => {
        if (!res.writableEnded) send(res, method, 400, { error: 'invalid-body' })
      })
    return
  }
  send(res, method, 405, { error: 'method' })
}
