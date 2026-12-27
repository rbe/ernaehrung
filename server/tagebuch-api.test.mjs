// id: ADR-0001
// id: ADR-0002
import { mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { createStore, handleTagebuchApi, validateDiary } from './tagebuch-api.mjs'

function response() {
  return {
    statusCode: 0,
    body: '',
    headers: {},
    writableEnded: false,
    setHeader(key, value) {
      this.headers[key] = value
    },
    end(payload) {
      this.body = payload
      this.writableEnded = true
    },
  }
}

function put(payload) {
  const raw = JSON.stringify(payload)
  return {
    method: 'PUT',
    on(event, cb) {
      if (event === 'data') cb(Buffer.from(raw))
      if (event === 'end') cb()
    },
  }
}

const entry = { id: 'e1', datum: '2026-10-04', mahlzeit: 'Mittag', essen: 'Reis' }

describe('local diary store', () => {
  it('creates a private empty diary and writes it atomically', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'ernaehrung-'))
    try {
      const file = path.join(dir, 'nested', 'tagebuch.json')
      const store = createStore(file)
      const first = store.read()
      expect(first.data.eintraege).toEqual([])
      expect(first.data.hinweis).toContain('Nicht in git')
      expect(statSync(file).mode & 0o777).toBe(0o600)

      const revision = store.write({ eintraege: [entry], tage: {} }, first.revision)
      expect(JSON.parse(readFileSync(file, 'utf8')).eintraege[0].essen).toBe('Reis')
      expect(store.read().revision).toBe(revision)
      expect(() => store.write({ eintraege: [], tage: {} }, first.revision)).toThrow(/conflict/)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('rejects data the UI could not read back', () => {
    expect(() => validateDiary(null)).toThrow(/invalid-data/)
    expect(() => validateDiary({ eintraege: {}, tage: {} })).toThrow(/invalid-data/)
    expect(() => validateDiary({ eintraege: [{ id: 'x', datum: '4.10.2026' }], tage: {} })).toThrow(/invalid-entry/)
    expect(() => validateDiary({ eintraege: [entry, entry], tage: {} })).toThrow(/duplicate-id/)
    expect(() => validateDiary({ eintraege: [], tage: { gestern: {} } })).toThrow(/invalid-day/)
    expect(validateDiary({ eintraege: [entry], tage: { '2026-10-04': { stuhl: '4' } } }).version).toBe(1)
  })

  it('serves GET and PUT with a revision check', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'ernaehrung-'))
    try {
      const file = path.join(dir, 'tagebuch.json')
      const store = createStore(file)
      const get = response()
      handleTagebuchApi({ method: 'GET' }, get, store)
      expect(get.statusCode).toBe(200)
      const loaded = JSON.parse(get.body)
      expect(loaded.path).toBe(file)

      const ok = response()
      handleTagebuchApi(put({ data: { eintraege: [entry], tage: {} }, revision: loaded.revision }), ok, store)
      await new Promise((resolve) => setTimeout(resolve, 20))
      expect(ok.statusCode).toBe(200)

      const stale = response()
      handleTagebuchApi(put({ data: { eintraege: [], tage: {} }, revision: loaded.revision }), stale, store)
      await new Promise((resolve) => setTimeout(resolve, 20))
      expect(stale.statusCode).toBe(409)
      expect(store.read().data.eintraege).toHaveLength(1)

      const bad = response()
      handleTagebuchApi(put({ data: { eintraege: 'nein', tage: {} } }), bad, store)
      await new Promise((resolve) => setTimeout(resolve, 20))
      expect(bad.statusCode).toBe(400)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})

// id: ADR-0002
describe('a save that the disk refuses', () => {
  it('answers 500 with a fixed text and logs only the error code', async () => {
    const full = Object.assign(new Error('ENOSPC: no space left on device, write /home/kim/tagebuch.json.tmp'), {
      code: 'ENOSPC',
    })
    const store = {
      write() {
        throw full
      },
    }
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      const res = response()
      handleTagebuchApi(put({ data: { eintraege: [], tage: {} } }), res, store)
      await new Promise((resolve) => setTimeout(resolve, 20))
      expect([res.statusCode, JSON.parse(res.body)]).toEqual([500, { error: 'write-failed' }])
      expect(log.mock.calls).toEqual([['Tagebuch: write failed (ENOSPC)']])
    } finally {
      log.mockRestore()
    }
  })
})
