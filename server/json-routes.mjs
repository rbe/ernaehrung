import { requestSchemaName, responseErrors, schemaErrors } from '../shared/validate.mjs'
import { problemText } from './planer/problems.mjs'
import { RequestError } from './request-error.mjs'

// JSON routes that shared/openapi.json describes: they check each body and each answer against it.

const MAX_BODY_BYTES = 1_000_000

function matchTemplate(template, segments) {
  const parts = template.split('/')
  if (parts.length !== segments.length) return null
  const params = {}
  for (const [index, part] of parts.entries()) {
    if (part.startsWith('{') && segments[index]) params[part.slice(1, -1)] = segments[index]
    else if (part !== segments[index]) return null
  }
  return params
}

function findRoute(routes, pathname) {
  const segments = pathname.split('/')
  for (const [template, methods] of Object.entries(routes)) {
    const params = matchTemplate(template, segments)
    if (params) return { template, methods, params }
  }
  return null
}

function decodeParams(params) {
  try {
    return Object.fromEntries(Object.entries(params).map(([key, value]) => [key, decodeURIComponent(value)]))
  } catch {
    throw new RequestError(400, 'Die Adresse ist ungültig.')
  }
}

// A body over the limit is read to its end and dropped, so that the answer reaches the client.
function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    req.on('data', (chunk) => {
      size += chunk.length
      if (size <= MAX_BODY_BYTES) chunks.push(chunk)
      else chunks.length = 0
    })
    req.on('end', () => {
      if (size > MAX_BODY_BYTES) reject(new RequestError(413, 'Die Anfrage ist zu groß.'))
      else resolve(Buffer.concat(chunks).toString('utf8'))
    })
    req.on('error', reject)
  })
}

// A page of another origin can send a body without a question only with another content type.
function assertJsonContent(req) {
  const [type] = String(req.headers['content-type'] ?? '').split(';')
  if (type.trim().toLowerCase() !== 'application/json') {
    throw new RequestError(400, 'Die Anfrage muss den Inhaltstyp application/json haben.')
  }
}

async function checkedBody(req, schema) {
  const text = await readBody(req)
  assertJsonContent(req)
  let body
  try {
    body = JSON.parse(text)
  } catch {
    throw new RequestError(400, 'Die Anfrage enthält kein gültiges JSON.')
  }
  const errors = schemaErrors(schema, body)
  if (errors) throw new RequestError(400, problemText(errors[0]))
  return body
}

function emit(res, status, body) {
  res.statusCode = status
  res.setHeader('cache-control', 'no-store')
  res.setHeader('x-content-type-options', 'nosniff')
  if (body === undefined) {
    res.end()
    return
  }
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.end(JSON.stringify(body))
}

/**
 * The request handler of `routes`: path template, then method, then `(storage, request) => answer`.
 * `request` holds `params`, `query`, `body`, and the services that the caller of `handle` adds.
 * `name` starts each log line, `failedText` is the German text of an unknown error, and
 * `safeText` gives the text of an error that a log line may hold, or null.
 */
export function createJsonRoutes(routes, { name, failedText, safeText = () => null }) {
  /**
   * Writes an answer, or 500 when it misses the contract.
   * Only the schema path and the keyword are logged: an answer holds personal data.
   */
  function sendChecked(res, method, template, { status, body }) {
    const errors = body === undefined ? null : responseErrors(method, template, status, body)
    if (!errors) {
      emit(res, status, body)
      return
    }
    const where = errors.map((e) => `${e.schemaPath} ${e.keyword}`).join('; ')
    console.error(`${name}: Antwort ${status} passt nicht zum Vertrag (${method} ${template}): ${where}`)
    emit(res, 500, { error: failedText })
  }

  // The text of a foreign error can quote data or an absolute path, so only its kind and its place are logged.
  function logFailure(error) {
    if (error instanceof RequestError) {
      console.error(`${name}: ${error.message}`)
      return
    }
    const what = safeText(error) ?? error?.code ?? error?.name ?? 'Fehler'
    const frames = String(error?.stack ?? '')
      .split('\n')
      .filter((line) => line.startsWith('    at '))
    console.error([`${name}: ${what}`, ...frames].join('\n'))
  }

  function errorAnswer(error) {
    const known = error instanceof RequestError
    const status = known ? error.status : 500
    if (status >= 500) logFailure(error)
    return { status, body: { error: known ? error.message : failedText } }
  }

  async function answer(storage, services, req, route, method) {
    const params = decodeParams(route.params)
    const query = new URLSearchParams(req.url.split('#')[0].split('?').slice(1).join('?'))
    const schema = requestSchemaName(method, route.template)
    const body = schema ? await checkedBody(req, schema) : undefined
    return route.methods[method](storage, { params, query, body, ...services })
  }

  async function respond(storage, services, req, res) {
    const route = findRoute(routes, req.url.split(/[?#]/)[0])
    if (!route) {
      emit(res, 404, { error: 'not-found' })
      return
    }
    const method = String(req.method).toLowerCase()
    if (!Object.hasOwn(route.methods, method)) {
      emit(res, 405, { error: 'method' })
      return
    }
    let result
    try {
      result = await answer(storage, services, req, route, method)
    } catch (error) {
      result = errorAnswer(error)
    }
    sendChecked(res, method, route.template, result)
  }

  return {
    /** Returns each handled operation as `method path`. */
    operations: () =>
      Object.entries(routes).flatMap(([template, methods]) =>
        Object.keys(methods).map((method) => `${method} ${template}`),
      ),
    handle: (storage, req, res, services = {}) => respond(storage, services, req, res).catch(logFailure),
    sendChecked,
    logFailure,
  }
}
