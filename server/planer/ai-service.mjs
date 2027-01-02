import fs from 'node:fs'
import https from 'node:https'
import path from 'node:path'

// The planner as a client of the AI service (rule 18 of ADR-0001 of rbe/orgme-contract). The service holds the
// provider, the model, and the keys. This program has a folder with a token and the certificate of the service.
// Both files are read at each request, because the service writes them when it starts.

export const AI_CLIENT_DIR_VARIABLE = 'ORGME_AI_CLIENT_DIR'
export const AI_URL_VARIABLE = 'ORGME_AI_URL'
export const AI_SERVICE_URL = 'https://127.0.0.1:4175'
export const AI_TOKEN_FILE = 'token'
export const AI_CERT_FILE = 'cert.pem'
export const AI_STATUS_PATH = '/status'
export const AI_CHAT_PATH = '/v1/chat/completions'
export const OWNER_ACTION_HEADER = 'x-orgme-owner-action'

const STATUS_TIMEOUT_MS = 5_000
const MAX_ANSWER_BYTES = 4 * 1024 * 1024

/** What the person reads for each failure. The first two are of this program, the others are codes of the service. */
export const AI_FAILURE_TEXT = {
  'not-started': 'Der KI-Dienst antwortet nicht. Er startet mit „make run“, wenn sein Image gebaut ist.',
  other: 'Die Anfrage an die KI ist fehlgeschlagen. Der Grund steht im Protokoll des Servers.',
  'not-set-up': 'Für den Essensplaner ist keine KI eingerichtet.',
  'owner-action-missing': 'Die Cloud-KI antwortet nur auf eine Anfrage, die du selbst startest.',
  unreachable: 'Die KI ist nicht erreichbar. Bitte prüfen, ob sie läuft und ob ihre Adresse stimmt.',
  'rejected-key': 'Der KI-Anbieter lehnt den Schlüssel ab. Bitte in den KI-Einstellungen prüfen.',
  // Only the AI service has this code, and not the contract of every app.
  'key-locked':
    'Der gespeicherte Schlüssel der KI ist gesperrt. Bitte mit „make run“ neu starten oder den Schlüssel in den KI-Einstellungen neu eingeben.',
  'not-found': 'Der KI-Anbieter kennt das Modell oder die Adresse nicht. Bitte beides in den KI-Einstellungen prüfen.',
  'rate-limited': 'Zu viele Anfragen an den KI-Anbieter. Bitte kurz warten und erneut versuchen.',
  'provider-error': 'Der KI-Anbieter meldet einen Fehler. Bitte später erneut versuchen.',
}

/** A failed question. The detail is for the log and holds no question, no answer, and no token. */
export class AiServiceError extends Error {
  constructor(failure, detail) {
    super(`KI-Dienst: ${failure} (${detail})`)
    this.name = 'AiServiceError'
    this.failure = failure
  }
}

function readClientFile(folder, name) {
  try {
    return fs.readFileSync(path.join(folder, name), 'utf8').trim()
  } catch (error) {
    if (error.code === 'ENOENT') throw new AiServiceError('not-started', `${name} fehlt`)
    throw new AiServiceError('other', `${name} ist nicht lesbar, ${error.code}`)
  }
}

// The token goes only over https.
function serviceUrl(address, route) {
  const url = URL.canParse(route, address) ? new URL(route, address) : null
  if (url?.protocol !== 'https:') throw new AiServiceError('other', `${AI_URL_VARIABLE} ist keine https-Adresse`)
  return url
}

function connectionFailure(error) {
  return new AiServiceError(error.code === 'ECONNREFUSED' ? 'not-started' : 'other', error.code ?? error.name)
}

/** Sends one request and gives the status and the text of the answer. It sets no time limit of its own. */
function exchange(url, { method, headers, ca, body, signal }) {
  return new Promise((resolve, reject) => {
    const fail = (error) => reject(signal?.aborted ? signal.reason : connectionFailure(error))
    // Without an agent each request has a connection of its own, so none is left from a service that stopped.
    const request = https.request(url, { method, headers, ca, signal, agent: false }, (answer) => {
      const chunks = []
      let bytes = 0
      answer.on('data', (chunk) => {
        bytes += chunk.length
        if (bytes > MAX_ANSWER_BYTES) request.destroy(Object.assign(new Error(), { code: 'Antwort zu groß' }))
        else chunks.push(chunk)
      })
      answer.on('error', fail)
      answer.on('end', () => resolve({ status: answer.statusCode, text: Buffer.concat(chunks).toString('utf8') }))
    })
    request.on('error', fail)
    request.end(body)
  })
}

function parsed(text) {
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

function answerFailure(status, body) {
  const known = Object.hasOwn(AI_FAILURE_TEXT, body?.code ?? '')
  return new AiServiceError(known ? body.code : 'other', `Status ${status}`)
}

const NO_AI = { provider: null, model: null, host: null, external: false }

/** The AI service as `ORGME_AI_CLIENT_DIR` and `ORGME_AI_URL` name it. Without the folder there is no AI. */
export function createAiService(env = process.env) {
  const folder = env[AI_CLIENT_DIR_VARIABLE] || null
  const address = env[AI_URL_VARIABLE] || AI_SERVICE_URL

  async function call(method, route, { headers, body, signal }) {
    if (!folder) throw new AiServiceError('not-started', `${AI_CLIENT_DIR_VARIABLE} fehlt`)
    const url = serviceUrl(address, route)
    const authorization = `Bearer ${readClientFile(folder, AI_TOKEN_FILE)}`
    const ca = readClientFile(folder, AI_CERT_FILE)
    const answer = await exchange(url, { method, headers: { ...headers, authorization }, ca, body, signal })
    const content = parsed(answer.text)
    if (answer.status !== 200 || content === null) throw answerFailure(answer.status, content)
    return content
  }

  return {
    folder,

    /** Which AI this program has. A failure is a state and never an error. */
    async state() {
      try {
        const signal = AbortSignal.timeout(STATUS_TIMEOUT_MS)
        const { ready, provider, model, host, external } = await call('GET', AI_STATUS_PATH, { signal })
        return { state: ready ? 'ready' : 'not-set-up', provider, model, host, external }
      } catch (error) {
        if (error.failure === 'not-started') return { state: 'not-started', ...NO_AI }
        console.error(`Planer: ${error instanceof AiServiceError ? error.message : `KI-Dienst: ${error.name}`}`)
        return { state: 'failed', ...NO_AI }
      }
    },

    /**
     * One question and the text of its answer. The header says that the owner started it with a button. So no
     * timer and no start of this program may call this. A slow local model can be silent for long, so only the
     * signal ends the question.
     */
    async ask(prompt, signal) {
      const answer = await call('POST', AI_CHAT_PATH, {
        headers: { 'content-type': 'application/json', [OWNER_ACTION_HEADER]: 'true' },
        body: JSON.stringify({ messages: [{ role: 'user', content: prompt }] }),
        signal,
      })
      const text = answer.choices?.[0]?.message?.content
      return typeof text === 'string' ? text : ''
    },
  }
}
