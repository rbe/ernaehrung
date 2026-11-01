import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const VERSION_TAG = /^v\d+\.\d+\.\d+$/

export function releaseLabel(refName, defaultBranch = '') {
  const name = String(refName || '')
  if (VERSION_TAG.test(name)) return name
  if (defaultBranch) {
    if (name === defaultBranch) return 'edge'
  } else if (name === 'master' || name === 'main') {
    return 'edge'
  }
  const cleaned = name
    .replace(/[^A-Za-z0-9_.-]+/g, '-')
    .replace(/^[.-]+|[.-]+$/g, '')
    .slice(0, 40)
  return `branch-${cleaned || 'manual'}`
}

export function imageVersion(label) {
  return label.startsWith('v') ? label.slice(1) : label
}

export function renderNotes({ tgz, repo, refName, defaultBranch = '' }) {
  const label = releaseLabel(refName, defaultBranch)
  const version = imageVersion(label)
  const image = repo ? `ghcr.io/${repo.toLowerCase()}:${version}` : ''
  return `# ${label}

## Container

Das Image ist \`${image}\` (linux/amd64).

\`\`\`sh
podman pull ${image}
mkdir -p data
podman run -d --name ernaehrung \\
  -p 127.0.0.1:4174:4174 \\
  -e PORT=4174 \\
  -e ERNAEHRUNG_FILE=/app/data/tagebuch.json \\
  -v "\$PWD/data:/app/data:Z" \\
  ${image}
\`\`\`

Danach https://127.0.0.1:4174 öffnen.

Das Zertifikat ist self-signed. Der erste Start schreibt es nach data/tls/cert.pem.

## npm

Der Befehl heißt \`ernaehrung\`. Installation aus dem Release-Tarball:

\`\`\`sh
npm install -g https://github.com/${repo}/releases/download/${label}/${tgz}
\`\`\`

Aus einem Checkout:

\`\`\`sh
npm install -g .
\`\`\`
`
}

function writeRelease(root) {
  const tgz = process.env.TGZ_NAME
  const repo = process.env.GITHUB_REPOSITORY
  const refName = process.env.GITHUB_REF_NAME
  if (!tgz || !repo || !refName) {
    console.error('TGZ_NAME, GITHUB_REPOSITORY, and GITHUB_REF_NAME are required')
    process.exit(1)
  }
  const defaultBranch = process.env.DEFAULT_BRANCH || ''
  const label = releaseLabel(refName, defaultBranch)
  const notes = renderNotes({ tgz, repo, refName, defaultBranch })
  fs.mkdirSync(path.join(root, 'build'), { recursive: true })
  fs.writeFileSync(path.join(root, 'build', 'release-tag'), `${label}\n`)
  process.stdout.write(notes)
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isMain) writeRelease(process.cwd())
