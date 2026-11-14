import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(fileURLToPath(new URL('..', import.meta.url)))

export function clientReleaseTag({ eventName = '', refName = '', version }) {
  if (!/^\d+\.\d+\.\d+$/.test(String(version || ''))) {
    throw new Error(`Client version ${version} is not major.minor.patch`)
  }
  const expected = `client-v${version}`
  if (eventName === 'push' && refName !== expected) {
    throw new Error(`Tag ${refName} does not match client version ${version}`)
  }
  return expected
}

function isMain() {
  const entry = process.argv[1]
  if (!entry) return false
  return path.resolve(entry) === fileURLToPath(import.meta.url)
}

if (isMain()) {
  const version = JSON.parse(readFileSync(path.join(root, 'client/package.json'), 'utf8')).version
  process.stdout.write(
    `${clientReleaseTag({
      eventName: process.env.GITHUB_EVENT_NAME,
      refName: process.env.GITHUB_REF_NAME,
      version,
    })}\n`,
  )
}
