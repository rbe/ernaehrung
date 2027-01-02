import fs from 'node:fs'
import https from 'node:https'
import path from 'node:path'
import { assistantTools } from './assistant-tools.mjs'
import { handleDiaryRoute, isDiaryRoute } from './diary-routes.mjs'
import { isPlannerPath } from './planer/planner-api.mjs'
import { LOGIN_ADDRESS } from './login-gate.mjs'
import { hasBearerToken, healthBody } from './subsystem.mjs'
import { handleTagebuchApi } from './tagebuch-api.mjs'

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
}

export function requestPathname(raw) {
  const value = String(raw || '/')
  const end = value.search(/[?#]/)
  const pathname = end === -1 ? value : value.slice(0, end)
  if (!pathname.startsWith('/')) return null
  return pathname
}

export function safeRelative(pathname) {
  if (typeof pathname !== 'string' || pathname.includes('\0')) return null
  let decoded
  try {
    decoded = decodeURIComponent(pathname)
  } catch {
    return null
  }
  if (decoded.includes('\0') || decoded.includes('\\')) return null
  if (decoded.split('/').includes('..')) return null
  const normalized = path.posix.normalize(decoded)
  const relative = normalized.replace(/^\/+/, '')
  if (!relative || relative === '.') return 'index.html'
  const parts = relative.split('/')
  if (parts.some((part) => part === '' || part === '..')) return null
  return relative
}

export function filesystemAssets(dist) {
  const resolved = path.resolve(dist)
  const root = fs.existsSync(resolved) ? fs.realpathSync(resolved) : resolved
  return (rel) => {
    if (typeof rel !== 'string' || rel.includes('\0')) return null
    const file = path.resolve(root, rel)
    let real
    try {
      real = fs.realpathSync(file)
    } catch {
      return null
    }
    if (real !== root && !real.startsWith(`${root}${path.sep}`)) return null
    if (!fs.statSync(real).isFile()) return null
    return fs.readFileSync(real)
  }
}

function sendFile(res, method, file, body) {
  res.statusCode = 200
  res.setHeader('content-type', TYPES[path.posix.extname(file)] || 'application/octet-stream')
  res.setHeader('cache-control', 'no-store')
  res.setHeader('x-content-type-options', 'nosniff')
  res.end(method === 'HEAD' ? undefined : body)
}

function sendJson(res, code, body) {
  res.statusCode = code
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.setHeader('cache-control', 'no-store')
  res.setHeader('x-content-type-options', 'nosniff')
  res.end(JSON.stringify(body))
}

function sendRead(req, res, body) {
  if (req.method === 'GET' || req.method === 'HEAD') sendJson(res, 200, body)
  else sendJson(res, 405, { error: 'method' })
}

function refuseWithoutToken(req, res, token) {
  if (token == null || hasBearerToken(req.headers.authorization, token)) return false
  res.setHeader('www-authenticate', 'Bearer')
  sendJson(res, 401, { error: 'unauthorized' })
  return true
}

function createListener({ cert, key }, handler) {
  if (cert == null || key == null) throw new Error('Missing TLS certificate')
  return https.createServer({ cert, key }, handler)
}

/** Tells the page where the owner signs out. */
function withLoginAddress(html) {
  return String(html).replace('</head>', `<meta name="login-service" content="${LOGIN_ADDRESS}" /></head>`)
}

/** `mayPass` is the login gate. Without it, only the token protects the routes. */
export function startServer({
  host,
  port,
  readAsset,
  store,
  planner,
  cert,
  key,
  token = null,
  mayPass = null,
  version = '0.0.0',
}) {
  function answer(req, res, pathname) {
    if (pathname === '/health') {
      sendRead(req, res, healthBody(version))
      return
    }
    if (pathname === '/tools') {
      sendRead(req, res, { tools: assistantTools })
      return
    }
    if (isDiaryRoute(pathname)) {
      handleDiaryRoute(req, res, store)
      return
    }
    if (pathname === '/api/tagebuch') {
      handleTagebuchApi(req, res, store)
      return
    }
    if (planner && isPlannerPath(pathname)) {
      planner.handle(req, res)
      return
    }
    // An unknown API path is an error, never the page.
    if (pathname.startsWith('/api/')) {
      sendJson(res, 404, { error: 'not-found' })
      return
    }
    const relative = safeRelative(pathname)
    if (!relative) {
      sendJson(res, 403, { error: 'forbidden' })
      return
    }
    let file = relative
    let body
    try {
      body = readAsset(relative)
      if (body == null && relative !== 'index.html') {
        file = 'index.html'
        body = readAsset('index.html')
      }
    } catch {
      sendJson(res, 500, { error: 'read-failed' })
      return
    }
    if (body == null) {
      sendJson(res, 404, { error: 'not-found' })
      return
    }
    sendFile(res, req.method, file, mayPass && file === 'index.html' ? withLoginAddress(body) : body)
  }

  async function answerSignedIn(req, res, pathname) {
    try {
      if (await mayPass(req, res, pathname)) answer(req, res, pathname)
    } catch (error) {
      console.error(error)
      if (res.headersSent) res.destroy()
      else sendJson(res, 500, { error: 'internal' })
    }
  }

  const server = createListener({ cert, key }, (req, res) => {
    const pathname = requestPathname(req.url)
    if (!pathname) sendJson(res, 400, { error: 'bad-request' })
    else if (mayPass) void answerSignedIn(req, res, pathname)
    else if (!refuseWithoutToken(req, res, token)) answer(req, res, pathname)
  })

  return new Promise((resolve, reject) => {
    const onError = (error) => {
      server.off('error', onError)
      reject(error)
    }
    server.on('error', onError)
    server.listen(port, host, () => {
      server.off('error', onError)
      resolve(server)
    })
  })
}
