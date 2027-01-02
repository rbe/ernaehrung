import fs from 'node:fs'
import https from 'node:https'
import path from 'node:path'

// The server as a client of the login service rbe/orgme-login (rule 20 of
// rbe/orgme-contract). ORGME_LOGIN_CLIENT_DIR names a folder with the secret of
// this app and the certificate of the service. Both are read at each request.
// The secret and a token go into no log line and no answer.

const DEFAULT_ADDRESS = 'https://host.containers.internal:8453'
const TIMEOUT_MS = 5_000
const MAX_ANSWER_BYTES = 100_000
const KEEP_MS = 60_000

/** Anybody on this machine can send a cookie, so the list of answers has an end. */
const MAX_KEPT_ANSWERS = 200

/** The service gives no answer, or not the one that it promises. */
export class LoginServiceError extends Error {
  constructor(detail, cause) {
    super(`login service: ${detail}`, { cause })
    this.name = 'LoginServiceError'
  }
}

/** The client folder, or null when the app runs without a login service. */
export function loginClientFolder(env = process.env) {
  return env.ORGME_LOGIN_CLIENT_DIR || null
}

function serverAddress(env) {
  const address = env.ORGME_LOGIN_URL || DEFAULT_ADDRESS
  if (!URL.canParse(address) || new URL(address).protocol !== 'https:') {
    throw new Error('ORGME_LOGIN_URL is not an https address')
  }
  return address.replace(/\/+$/, '')
}

function readAccess(folder) {
  try {
    const secret = fs.readFileSync(path.join(folder, 'secret'), 'utf8').trim()
    const ca = fs.readFileSync(path.join(folder, 'cert.pem'), 'utf8')
    return { secret, ca }
  } catch (error) {
    throw new LoginServiceError(`its files cannot be read (${error.code})`, error)
  }
}

function send(address, { method, headers, ca, body }) {
  return new Promise((resolve, reject) => {
    const signal = AbortSignal.timeout(TIMEOUT_MS)
    const request = https.request(address, { method, headers, ca, signal, agent: false }, (answer) => {
      let text = ''
      answer.setEncoding('utf8')
      answer.on('data', (part) => {
        text += part
        if (text.length > MAX_ANSWER_BYTES) request.destroy(new Error('the answer is too long'))
      })
      answer.on('error', reject)
      answer.on('end', () => resolve({ status: answer.statusCode, text }))
    })
    request.on('error', reject)
    request.end(body)
  })
}

function fieldsOf({ status, text }) {
  try {
    const fields = JSON.parse(text)
    if (typeof fields === 'object' && fields !== null) return fields
  } catch {
    // Not JSON: the error below says it with the status.
  }
  throw new LoginServiceError(`status ${status} without JSON`)
}

/** `app` is the name of this app at the service, and `folder` its client folder. */
export function loginService({ app, folder, env = process.env }) {
  const address = serverAddress(env)
  const kept = new Map()

  async function ask(route, form) {
    const { secret, ca } = readAccess(folder)
    const body = form && new URLSearchParams(form).toString()
    const headers = form && {
      authorization: `Basic ${Buffer.from(`${app}:${secret}`).toString('base64')}`,
      'content-type': 'application/x-www-form-urlencoded',
      'content-length': Buffer.byteLength(body),
    }
    try {
      return await send(address + route, { method: form ? 'POST' : 'GET', headers, ca, body })
    } catch (error) {
      throw new LoginServiceError(`no answer (${error.code ?? error.name})`, error)
    }
  }

  async function askIsActive(token) {
    const answer = await ask('/introspection', { token })
    if (answer.status !== 200) throw new LoginServiceError(`status ${answer.status}`)
    return fieldsOf(answer).active === true
  }

  /** Requests at the same time share one question. A failure is no answer to keep. */
  function askOnce(token) {
    const active = askIsActive(token)
    kept.set(token, { active, until: Date.now() + KEEP_MS })
    active.catch(() => kept.delete(token))
    if (kept.size > MAX_KEPT_ANSWERS) kept.delete(kept.keys().next().value)
    return active
  }

  return {
    /** Throws a LoginServiceError when nobody can sign in now. */
    async check() {
      const { status } = await ask('/health')
      if (status !== 200) throw new LoginServiceError(`status ${status}`)
    },
    /** The access token for a code, or null when the service refuses the code. */
    async tokenOfCode({ code, verifier, callback }) {
      const answer = await ask('/token', {
        grant_type: 'authorization_code',
        code,
        code_verifier: verifier,
        redirect_uri: callback,
      })
      if (answer.status === 400) return null
      const { access_token: token } = fieldsOf(answer)
      if (answer.status !== 200 || typeof token !== 'string') throw new LoginServiceError(`status ${answer.status}`)
      return token
    },
    isActive(token) {
      const known = kept.get(token)
      if (known && known.until > Date.now()) return known.active
      kept.delete(token)
      return askOnce(token)
    },
  }
}
