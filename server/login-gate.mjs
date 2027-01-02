import crypto from 'node:crypto'
import { LoginServiceError } from './login-service.mjs'

// Who may call this app when a login service signs the owner in (rule 20 of
// rbe/orgme-contract). `/login` and `/login/callback` sign a browser in, and
// each other request needs an active token, except `GET /health`.

/** Where a browser finds the service. Its cookies do not mix with those of 127.0.0.1. */
export const LOGIN_ADDRESS = 'https://localhost:8453'

const START = '/login'
const CALLBACK = '/login/callback'
const OWN_HOSTS = new Set(['127.0.0.1', 'localhost'])
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

const STEP_SECONDS = 60 * 60
const TOKEN_SECONDS = 90 * 24 * 60 * 60

/**
 * A foreign page can open `/login` again and again. A browser with too many
 * cookies is refused, and it sends the cookies of every app on 127.0.0.1.
 */
const MAX_OPEN_STEPS = 3
const MAX_PAGE_LENGTH = 200

const REFUSED = ['Die Anmeldung ist nicht gelungen.', 'The sign-in did not succeed.']
const SILENT = [
  'Der Anmeldedienst antwortet nicht. „make run“ im Ordner dieser App startet ihn.',
  'The login service does not answer. “make run” in the folder of this app starts it.',
]

function sendJson(res, status, error) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
  res.end(JSON.stringify({ error }))
}

function sendPage(res, status, [de, en]) {
  res.writeHead(status, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' })
  res.end(
    `<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${de}</title><p>${de}</p><p lang="en">${en}</p><p><a href="${START}">Erneut anmelden / <span lang="en">Sign in again</span></a></p></html>`,
  )
}

function redirect(res, location) {
  res.writeHead(303, { location, 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' })
  res.end()
}

const cookiesOf = (req) =>
  (req.headers.cookie ?? '').split(';').map((pair) => {
    const [name, ...value] = pair.trim().split('=')
    return { name, value: value.join('=') }
  })

const cookieValue = (req, name) => cookiesOf(req).find((cookie) => cookie.name === name)?.value ?? ''

/** `Lax`, because the browser comes back from the page of the login service. */
function setCookie(res, name, value, seconds) {
  res.appendHeader('set-cookie', `${name}=${value}; Max-Age=${seconds}; Path=/; HttpOnly; Secure; SameSite=Lax`)
}

const hashOf = (text) => crypto.createHash('sha256').update(text)

const sameText = (a, b) => crypto.timingSafeEqual(hashOf(a).digest(), hashOf(b).digest())

/** The address that a request names. Null when it is not this machine, as after DNS rebinding. */
function ownAddress(req) {
  const address = `https://${req.headers.host ?? ''}`
  if (!URL.canParse(address)) return null
  const url = new URL(address)
  return OWN_HOSTS.has(url.hostname) ? url : null
}

/**
 * A page of this app. `URL` reads `//host` and `/\host` as a browser does, and
 * it makes `//host` of `/.//host`, so the result is checked too.
 */
function ownPage(to) {
  const base = 'https://127.0.0.1'
  if (typeof to !== 'string' || !to.startsWith('/') || !URL.canParse(to, base)) return '/'
  const { origin, pathname, search } = new URL(to, base)
  const page = pathname + search
  const isOther = origin !== base || page.startsWith('//') || page.startsWith(START) || page.length > MAX_PAGE_LENGTH
  return isOther ? '/' : page
}

/** Whether the browser opens a page, and does not load a part of one. */
function opensPage(req) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return false
  const mode = req.headers['sec-fetch-mode']
  return mode ? mode === 'navigate' : (req.headers.accept ?? '').includes('text/html')
}

/**
 * `app` is the name of this app at the service. `hasToken` says whether a
 * request has the token of ORGME_TOKEN_FILE, which a script uses.
 */
export function createLoginGate({ app, service, hasToken = () => false }) {
  const tokenCookie = `__Host-${app}-login-token`
  const stepPrefix = `__Host-${app}-login-step-`

  /** Each sign-in has a cookie of its own, because two tabs can sign in at the same time. */
  const stepCookie = (state) => stepPrefix + hashOf(state).digest('hex').slice(0, 8)

  /** Forgets the oldest sign-ins that this browser did not finish. It sends the oldest cookie first. */
  function forgetOldSteps(req, res) {
    const open = cookiesOf(req).filter(({ name }) => name.startsWith(stepPrefix))
    const old = open.slice(0, Math.max(0, open.length - MAX_OPEN_STEPS + 1))
    for (const { name } of old) setCookie(res, name, '', 0)
  }

  function readStep(req, given) {
    try {
      const text = Buffer.from(cookieValue(req, stepCookie(given)), 'base64url').toString()
      const { state, verifier, page } = JSON.parse(text)
      const isStep = typeof state === 'string' && typeof verifier === 'string'
      return isStep && sameText(given, state) ? { verifier, page: ownPage(page) } : null
    } catch {
      return null // No cookie, or not one of this route: the owner starts again.
    }
  }

  async function start(req, res, address, query) {
    const page = ownPage(query.get('to'))
    if (address.hostname !== '127.0.0.1') {
      address.hostname = '127.0.0.1'
      return redirect(res, `${address.origin}${START}?${new URLSearchParams({ to: page })}`)
    }
    await service.check()
    const [state, verifier] = [0, 1].map(() => crypto.randomBytes(32).toString('base64url'))
    forgetOldSteps(req, res)
    const step = Buffer.from(JSON.stringify({ state, verifier, page })).toString('base64url')
    setCookie(res, stepCookie(state), step, STEP_SECONDS)
    const asked = new URLSearchParams({
      client_id: app,
      response_type: 'code',
      scope: 'openid',
      redirect_uri: address.origin + CALLBACK,
      state,
      code_challenge: hashOf(verifier).digest('base64url'),
      code_challenge_method: 'S256',
    })
    redirect(res, `${LOGIN_ADDRESS}/auth?${asked}`)
  }

  async function finish(req, res, address, query) {
    const [code, state] = [query.get('code'), query.get('state')]
    const step = code && state ? readStep(req, state) : null
    if (step === null) return sendPage(res, 400, REFUSED)
    setCookie(res, stepCookie(state), '', 0)
    const callback = address.origin + CALLBACK
    const token = await service.tokenOfCode({ code, verifier: step.verifier, callback })
    if (token === null) return sendPage(res, 400, REFUSED)
    setCookie(res, tokenCookie, token, TOKEN_SECONDS)
    redirect(res, step.page)
  }

  async function isSignedIn(req) {
    const token = cookieValue(req, tokenCookie)
    return token !== '' && (await service.isActive(token))
  }

  function refuse(req, res) {
    if (opensPage(req)) return redirect(res, `${START}?${new URLSearchParams({ to: req.url })}`)
    res.setHeader('www-authenticate', 'Bearer')
    sendJson(res, 401, 'unauthorized')
  }

  /** Answers a request that may not pass, and then returns false. */
  async function pass(req, res, pathname) {
    if (hasToken(req)) return true
    if (pathname === '/health' && SAFE_METHODS.has(req.method)) return true
    const address = ownAddress(req)
    const origin = req.headers.origin
    if (address === null) sendJson(res, 403, 'foreign-host')
    else if (!SAFE_METHODS.has(req.method) && origin !== undefined && origin !== address.origin)
      sendJson(res, 403, 'foreign-origin')
    else if (pathname === START || pathname === CALLBACK) {
      const { searchParams } = new URL(req.url, address)
      if (req.method !== 'GET') sendJson(res, 405, 'method')
      else await (pathname === START ? start : finish)(req, res, address, searchParams)
    } else if (await isSignedIn(req)) return true
    else refuse(req, res)
    return false
  }

  /** Whether the request may go on to the routes of the app. If not, it has its answer. */
  return async function mayPass(req, res, pathname) {
    try {
      return await pass(req, res, pathname)
    } catch (error) {
      if (!(error instanceof LoginServiceError)) throw error
      console.error(error.message)
      if (opensPage(req)) sendPage(res, 503, SILENT)
      else sendJson(res, 503, 'login-service-silent')
      return false
    }
  }
}
