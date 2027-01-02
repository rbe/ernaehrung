// id: ADR-0002
// id: ADR-0010
// id: ADR-2026-12-25-qth
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import https from 'node:https'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { ConflictError, ContractError, createClient } from '../client/src/index.ts'
import { createStore, handleTagebuchApi } from '../server/tagebuch-api.mjs'
import { diaryOperations, isDiaryRoute } from '../server/diary-routes.mjs'
import { isPlannerPath, plannerOperations } from '../server/planer/planner-api.mjs'
import { startServer } from '../server/server.mjs'
import { generateSelfSignedCertificate } from '../server/tls-cert.mjs'
import { blankDay, blankMeal } from '../src/model.ts'
import { spec } from '../shared/validate.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const tls = generateSelfSignedCertificate()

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

function diary() {
  const when = new Date('2026-10-04T12:00:00')
  return {
    eintraege: [{ ...blankMeal(when), id: 'e1', essen: 'Reis' }],
    tage: { '2026-10-04': blankDay('2026-10-04') },
  }
}

function insecureFetch(url, init = {}) {
  return new Promise((resolve, reject) => {
    const target = new URL(url)
    const req = https.request(
      {
        host: target.hostname,
        port: target.port,
        path: `${target.pathname}${target.search}`,
        method: init.method || 'GET',
        headers: init.headers,
        rejectUnauthorized: false,
      },
      (res) => {
        const chunks = []
        res.on('data', (chunk) => chunks.push(chunk))
        res.on('end', () => {
          resolve(new Response(Buffer.concat(chunks), { status: res.statusCode }))
        })
      },
    )
    req.on('error', reject)
    if (init.body) req.write(init.body)
    req.end()
  })
}

describe('openapi contract', () => {
  it('describes the diary API, the health route, and the bearer token of ADR-0010', () => {
    expect(spec.security).toEqual([{ bearer: [] }])
    expect(spec.components.securitySchemes).toEqual({
      bearer: expect.objectContaining({ type: 'http', scheme: 'bearer' }),
    })
    expect(Object.keys(spec.paths)).toEqual([
      '/health',
      '/tools',
      '/persons',
      '/person-links',
      '/api/tagebuch',
      '/api/tagebuch/mahlzeiten',
      '/api/tagebuch/mahlzeiten/{id}',
      '/api/tagebuch/tage',
      '/api/tagebuch/tage/{datum}',
      '/api/tagebuch/auswertung',
      '/api/planer/persons',
      '/api/planer/persons/{id}',
      '/api/planer/profiles',
      '/api/planer/profiles/{id}',
      '/api/planer/words',
      '/api/planer/words/{name}',
      '/api/planer/flats',
      '/api/planer/flats/{id}',
      '/api/planer/flats/{id}/fridge/{ingredient}',
      '/api/planer/trips',
      '/api/planer/trips/{id}',
      '/api/planer/recipes',
      '/api/planer/recipes/{id}',
      '/api/planer/recipe-search',
      '/api/planer/recipes/{id}/votes/{personId}',
      '/api/planer/presence/{date}/{personId}',
      '/api/planer/mealplans/{date}/{flatId}',
      '/api/planer/mealplans/{date}/{flatId}/meals',
      '/api/planer/week',
      '/api/planer/day',
      '/api/planer/shopping',
      '/api/planer/onboarding',
      '/api/planer/ai',
      '/api/planer/recipe-suggestions',
      '/api/planer/recipe-adaptations',
      '/api/planer/word-questions',
      '/jobs/{id}',
    ])
    expect(Object.keys(spec.paths['/api/tagebuch']).sort()).toEqual(['get', 'put'])
  })

  it('has one planner handler for each planner operation of the spec, and no other', () => {
    const operations = Object.entries(spec.paths)
      .filter(([template]) => isPlannerPath(template))
      .flatMap(([template, methods]) => Object.keys(methods).map((method) => `${method} ${template}`))
    expect(plannerOperations().sort()).toEqual(operations.sort())
  })

  it('has one handler for each operation on single records of the diary, and no other', () => {
    // id: ADR-2026-12-29-fvt
    const operations = Object.entries(spec.paths)
      .filter(([template]) => isDiaryRoute(template))
      .flatMap(([template, methods]) => Object.keys(methods).map((method) => `${method} ${template}`))
    expect(diaryOperations().sort()).toEqual(operations.sort())
  })

  it('declares 400 for each planner operation with a part in the address', () => {
    // id: ADR-2026-12-25-qth
    for (const [template, methods] of Object.entries(spec.paths)) {
      if (!isPlannerPath(template) || !template.includes('{')) continue
      for (const [method, operation] of Object.entries(methods)) {
        expect(operation.responses, `${method} ${template}`).toHaveProperty('400')
      }
    }
  })

  it('keeps the generated types on the spec', () => {
    execFileSync(process.execPath, ['shared/generate.mjs', '--check'], { cwd: root, stdio: 'pipe' })
  })

  it('is the test the server and the client both run', () => {
    for (const file of ['server/package.json', 'client/package.json']) {
      const pkg = JSON.parse(readFileSync(path.join(root, file), 'utf8'))
      expect(pkg.scripts.test, file).toContain('shared/contract.test.mjs')
    }
  })

  it('checks the handler replies and a UI-shaped diary', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'foodie-contract-'))
    try {
      const store = createStore(path.join(dir, 'tagebuch.json'))
      const got = response()
      handleTagebuchApi({ method: 'GET' }, got, store)
      expect(got.statusCode).toBe(200)
      const loaded = JSON.parse(got.body)
      expect(loaded.data.eintraege).toEqual([])

      const saved = response()
      handleTagebuchApi(put({ data: diary(), revision: loaded.revision }), saved, store)
      await new Promise((resolve) => setTimeout(resolve, 20))
      expect(saved.statusCode).toBe(200)
      expect(JSON.parse(saved.body).ok).toBe(true)

      const rejected = response()
      handleTagebuchApi(put({ data: { eintraege: 'nein', tage: {} } }), rejected, store)
      await new Promise((resolve) => setTimeout(resolve, 20))
      expect(rejected.statusCode).toBe(400)
      expect(JSON.parse(rejected.body).error).toBe('invalid-data')

      const wrongMethod = response()
      handleTagebuchApi({ method: 'POST' }, wrongMethod, store)
      expect(wrongMethod.statusCode).toBe(405)
      expect(JSON.parse(wrongMethod.body).error).toBe('method')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('talks to the server through the typed client', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'foodie-client-'))
    const server = await startServer({
      host: '127.0.0.1',
      port: 0,
      store: createStore(path.join(dir, 'tagebuch.json')),
      readAsset: () => null,
      cert: tls.cert,
      key: tls.key,
    })
    try {
      const { port } = server.address()
      const client = createClient({ baseUrl: `https://127.0.0.1:${port}`, fetch: insecureFetch })
      const loaded = await client.getTagebuch()
      expect(loaded.data.eintraege).toEqual([])
      const saved = await client.putTagebuch({ data: diary(), revision: loaded.revision })
      expect(saved.ok).toBe(true)
      const again = await client.getTagebuch()
      expect(again.data.eintraege[0].essen).toBe('Reis')
      await expect(client.putTagebuch({ data: diary(), revision: loaded.revision })).rejects.toBeInstanceOf(
        ConflictError,
      )
    } finally {
      await new Promise((resolve) => server.close(resolve))
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('refuses a request or a reply that leaves the spec', async () => {
    const calls = []
    const client = createClient({
      baseUrl: 'https://diary.example',
      fetch: async (url, init) => {
        calls.push({ url, method: init?.method })
        return new Response(JSON.stringify({ error: 'conflict' }), { status: 409 })
      },
    })
    await expect(client.putTagebuch({ data: { eintraege: [], tage: { gestern: {} } } })).rejects.toBeInstanceOf(
      ContractError,
    )
    expect(calls).toEqual([])

    await expect(client.putTagebuch({ data: { eintraege: [], tage: {} } })).rejects.toBeInstanceOf(ConflictError)
    expect(calls).toEqual([{ url: 'https://diary.example/api/tagebuch', method: 'PUT' }])

    const broken = createClient({
      baseUrl: 'https://diary.example',
      fetch: async () => new Response(JSON.stringify({ nope: true }), { status: 200 }),
    })
    await expect(broken.getTagebuch()).rejects.toBeInstanceOf(ContractError)
  })
})
