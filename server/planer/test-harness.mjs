import { mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'node:fs'
import https from 'node:https'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { startServer } from '../server.mjs'
import { createStore } from '../tagebuch-api.mjs'
import { generateSelfSignedCertificate } from '../tls-cert.mjs'
import { createPlanner } from './planner-api.mjs'

// A running server with a planner in a temporary folder, for the tests.

const tls = generateSelfSignedCertificate()

function send(port, method, pathname, body, headers = { 'content-type': 'application/json' }) {
  return new Promise((resolve, reject) => {
    const req = https.request(
      { host: '127.0.0.1', port, method, path: pathname, headers, rejectUnauthorized: false },
      (res) => {
        const chunks = []
        res.on('data', (chunk) => chunks.push(chunk))
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8')
          resolve({ status: res.statusCode, text, body: text ? JSON.parse(text) : undefined })
        })
      },
    )
    req.on('error', reject)
    req.end(body)
  })
}

export async function startPlanner() {
  const root = mkdtempSync(path.join(tmpdir(), 'ernaehrung-planer-'))
  const dir = path.join(root, 'planer')
  const planner = createPlanner(dir)
  const server = await startServer({
    host: '127.0.0.1',
    port: 0,
    store: createStore(path.join(root, 'tagebuch.json')),
    planner,
    readAsset: () => Buffer.from('<div id="root"></div>'),
    cert: tls.cert,
    key: tls.key,
  })
  const { port } = server.address()
  const call = (method, pathname, body, headers) =>
    send(port, method, pathname, body === undefined || typeof body === 'string' ? body : JSON.stringify(body), headers)
  const create = async (list, input) => (await call('POST', `/api/planer/${list}`, input)).body
  return {
    root,
    dir,
    planner,
    call,
    create,
    file: (name) => path.join(dir, name),
    text: (name) => readFileSync(path.join(dir, name), 'utf8'),
    json: (name) => JSON.parse(readFileSync(path.join(dir, name), 'utf8')),
    plant(name, text) {
      mkdirSync(dir, { recursive: true })
      writeFileSync(path.join(dir, name), text)
    },
    async stop() {
      server.closeAllConnections()
      await new Promise((resolve) => server.close(resolve))
      rmSync(root, { recursive: true, force: true })
    },
  }
}
