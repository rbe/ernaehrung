// id: ADR-0003
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import https from 'node:https'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { loginGate } from './cli.mjs'
import { filesystemAssets, startServer } from './server.mjs'
import { createStore } from './tagebuch-api.mjs'
import { generateSelfSignedCertificate } from './tls-cert.mjs'
import { createAiService } from './planer/ai-service.mjs'
import { createPlanner } from './planer/planner-api.mjs'

const MINUTE_MS = 60_000
const SECRET = '5'.repeat(64)
const SCRIPT_TOKEN = 'a'.repeat(64)
const tls = generateSelfSignedCertificate()

let dir
let service
let login
let app
let origin

/** The login service as the server of foodie sees it. */
function startLoginService() {
  const basic = `Basic ${Buffer.from(`foodie:${SECRET}`).toString('base64')}`
  login = { active: true, status: 200, questions: 0, exchanges: [] }
  service = https.createServer({ cert: tls.cert, key: tls.key }, async (req, res) => {
    let text = ''
    for await (const part of req) text += part
    const form = Object.fromEntries(new URLSearchParams(text))
    const answer = (status, body) => res.writeHead(status).end(JSON.stringify(body))
    if (req.url === '/health') return answer(login.status, { name: 'login' })
    if (req.headers.authorization !== basic) return answer(401, { error: 'invalid_client' })
    if (req.url === '/token') {
      login.exchanges.push(form)
      return form.code === 'the-code'
        ? answer(200, { access_token: 'the-token' })
        : answer(400, { error: 'invalid_grant' })
    }
    login.questions += 1
    answer(200, { active: login.active && form.token === 'the-token' })
  })
  return new Promise((resolve) => service.listen(0, '127.0.0.1', resolve))
}

function stopLoginService() {
  return new Promise((resolve) => {
    service.close(resolve)
    service.closeAllConnections()
  })
}

beforeAll(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'foodie-login-'))
  mkdirSync(path.join(dir, 'dist'))
  mkdirSync(path.join(dir, 'client'))
  writeFileSync(path.join(dir, 'dist', 'index.html'), '<head></head><div id="root"></div>')
  writeFileSync(path.join(dir, 'client', 'secret'), `${SECRET}\n`)
  writeFileSync(path.join(dir, 'client', 'cert.pem'), tls.cert)
})

afterAll(() => rmSync(dir, { recursive: true, force: true }))

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.spyOn(console, 'error').mockImplementation(() => {})
  await startLoginService()
  const env = {
    ORGME_LOGIN_CLIENT_DIR: path.join(dir, 'client'),
    ORGME_LOGIN_URL: `https://127.0.0.1:${service.address().port}`,
  }
  app = await startServer({
    host: '127.0.0.1',
    port: 0,
    store: createStore(path.join(dir, 'tagebuch.json')),
    planner: createPlanner(path.join(dir, 'planer'), createAiService({})),
    readAsset: filesystemAssets(path.join(dir, 'dist')),
    cert: tls.cert,
    key: tls.key,
    mayPass: loginGate(env, SCRIPT_TOKEN),
  })
  origin = `https://127.0.0.1:${app.address().port}`
})

afterEach(async () => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  app.close()
  if (service.listening) await stopLoginService()
})

function get(route, headers = {}, { method = 'GET', body } = {}) {
  return new Promise((resolve, reject) => {
    const req = https.request(origin + route, { method, headers, ca: tls.cert, servername: 'localhost' }, (res) => {
      let text = ''
      res.on('data', (part) => (text += part))
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, text }))
    })
    req.on('error', reject)
    req.end(body)
  })
}

/** What the browser sends next: the cookies that the answer sets. */
const cookiesOf = ({ headers }) => ({
  cookie: (headers['set-cookie'] ?? []).map((line) => line.split(';')[0]).join('; '),
})

const queryOf = ({ headers }) => new URL(headers.location).searchParams

async function signIn(to = '/') {
  const start = await get(`/login?to=${encodeURIComponent(to)}`)
  const back = await get(`/login/callback?code=the-code&state=${queryOf(start).get('state')}`, cookiesOf(start))
  return { start, back, signedIn: cookiesOf(back) }
}

describe('the sign-in at the login service', () => {
  it('opens the page again that the owner wanted, with a token as a cookie', async () => {
    const { start, back, signedIn } = await signIn('/woche?q=a')
    expect(start.status).toBe(303)
    expect(start.headers.location).toMatch(/^https:\/\/localhost:8453\/auth\?/)
    const query = queryOf(start)
    expect(query.get('client_id')).toBe('foodie')
    expect(query.get('redirect_uri')).toBe(`${origin}/login/callback`)
    expect(back.headers.location).toBe('/woche?q=a')
    const [sent] = login.exchanges
    expect(sent.redirect_uri).toBe(query.get('redirect_uri'))
    expect(createHash('sha256').update(sent.code_verifier).digest('base64url')).toBe(query.get('code_challenge'))
    const cookie = back.headers['set-cookie'].find((line) => line.includes('the-token'))
    expect(cookie).toMatch(/^__Host-foodie-login-token=the-token; /)
    for (const part of ['HttpOnly', 'Secure', 'SameSite=Lax', 'Path=/']) expect(cookie).toContain(part)
    expect((await get('/api/tagebuch', signedIn)).status).toBe(200)
    expect((await get('/', signedIn)).text).toContain('<meta name="login-service" content="https://localhost:8453" />')
  })

  it('goes back only to a page of foodie', async () => {
    const others = ['https://example.org', '//example.org', '/\\example.org', '/.//example.org', '/%2e//example.org']
    for (const to of [...others, '/login?to=/login', `/${'a'.repeat(200)}`]) {
      expect((await signIn(to)).back.headers.location).toBe('/')
    }
  })

  it('goes from localhost to the address that the login service knows', async () => {
    const answer = await get('/login?to=/woche', { host: `localhost:${app.address().port}` })
    expect(answer.headers.location).toBe(`${origin}/login?to=%2Fwoche`)
  })

  it('refuses an answer that this browser did not ask for', async () => {
    const start = await get('/login')
    const state = queryOf(start).get('state')
    const own = cookiesOf(start)
    const refused = [
      await get(`/login/callback?code=the-code&state=${state}`),
      await get('/login/callback?code=the-code&state=other', own),
      await get(`/login/callback?error=access_denied&state=${state}`, own),
      await get(`/login/callback?code=old&state=${state}`, own),
    ]
    for (const answer of refused) {
      expect(answer.status).toBe(400)
      expect(String(answer.headers['set-cookie'])).not.toContain('the-token')
    }
  })

  it('works in two tabs at the same time', async () => {
    const tabs = [await get('/login?to=/a'), await get('/login?to=/b')]
    const cookie = tabs.map((tab) => cookiesOf(tab).cookie).join('; ')
    const pages = tabs.map(async (tab) => {
      const route = `/login/callback?code=the-code&state=${queryOf(tab).get('state')}`
      return (await get(route, { cookie })).headers.location
    })
    expect(await Promise.all(pages)).toEqual(['/a', '/b'])
  })

  it('keeps only the three newest sign-ins that are not finished', async () => {
    const names = [1, 2, 3, 4, 5, 6].map((n) => `__Host-foodie-login-step-${n}`)
    const answer = await get('/login', { cookie: names.map((name) => `${name}=x`).join('; ') })
    const cleared = answer.headers['set-cookie'].filter((line) => line.includes('Max-Age=0;'))
    expect(cleared.map((line) => line.split('=')[0])).toEqual(names.slice(0, 4))
  })
})

describe('a request with a login service', () => {
  it('goes to the sign-in for a page, and is refused for the rest', async () => {
    for (const headers of [{ 'sec-fetch-mode': 'navigate' }, { accept: 'text/html' }]) {
      const page = await get('/woche?q=a', headers)
      expect([page.status, page.headers.location]).toEqual([303, '/login?to=%2Fwoche%3Fq%3Da'])
    }
    expect((await get('/api/tagebuch', { origin: 'null' }, { method: 'PUT' })).status).toBe(403)
    for (const route of ['/api/tagebuch', '/tools', '/index.html']) {
      const answer = await get(route, { cookie: '__Host-foodie-login-token=other' })
      expect([answer.status, answer.text]).toEqual([401, '{"error":"unauthorized"}'])
    }
    expect((await get('/health')).status).toBe(200)
  })

  it('opens the planner and the persons too, and only after the sign-in', async () => {
    const { signedIn } = await signIn()
    for (const route of ['/api/planer/flats', '/persons?id=e1', '/person-links', '/tools']) {
      expect((await get(route)).status, route).toBe(401)
      expect((await get(route, signedIn)).status, route).toBe(200)
    }
    expect((await get('/jobs/none')).status).toBe(401)
    expect((await get('/jobs/none', signedIn)).status).toBe(404)
  })

  it('may use the token file instead', async () => {
    const script = { authorization: `Bearer ${SCRIPT_TOKEN}` }
    expect((await get('/api/tagebuch', script)).status).toBe(200)
    expect(login.questions).toBe(0)
  })

  it('is refused for a foreign host name and for a change from a foreign page', async () => {
    const { signedIn } = await signIn()
    expect((await get('/api/tagebuch', { ...signedIn, host: 'example.org' })).status).toBe(403)
    const { data, revision } = JSON.parse((await get('/api/tagebuch', signedIn)).text)
    const save = { method: 'PUT', body: JSON.stringify({ data, revision }) }
    const foreign = { ...signedIn, origin: 'https://127.0.0.1:1', 'content-type': 'application/json' }
    expect((await get('/api/tagebuch', foreign, save)).text).toBe('{"error":"foreign-origin"}')
    expect((await get('/api/tagebuch', { ...foreign, origin }, save)).status).toBe(200)
  })

  it('is refused at most a minute after the sign-out, and asks once a minute', async () => {
    const { signedIn } = await signIn()
    await Promise.all([1, 2, 3].map(() => get('/api/tagebuch', signedIn)))
    expect(login.questions).toBe(1)
    login.active = false
    vi.setSystemTime(Date.now() + MINUTE_MS)
    expect((await get('/api/tagebuch', signedIn)).status).toBe(401)
  })

  it('is refused with a reason while the login service is silent', async () => {
    const { signedIn } = await signIn()
    login.status = 500
    expect((await get('/login')).status).toBe(503)
    await stopLoginService()
    const answer = await get('/api/tagebuch', signedIn)
    expect([answer.status, answer.text]).toEqual([503, '{"error":"login-service-silent"}'])
    const page = await get('/', { ...signedIn, accept: 'text/html' })
    expect([page.status, page.text.includes('make run')]).toEqual([503, true])
    expect(console.error).toHaveBeenCalledTimes(3)
    expect(console.error.mock.calls.join()).not.toMatch(/the-token|5555/)
  })
})

describe('the login gate', () => {
  it('exists only with the client folder, and not under OrgMe', () => {
    expect(loginGate({}, null)).toBeNull()
    expect(loginGate({ ORGME_LOGIN_CLIENT_DIR: dir, ORGME_SUBSYSTEM_DIR: dir }, null)).toBeNull()
    expect(() => loginGate({ ORGME_LOGIN_CLIENT_DIR: dir, ORGME_LOGIN_URL: 'http://127.0.0.1' }, null)).toThrow(
      'not an https address',
    )
  })
})
