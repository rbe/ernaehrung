import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const root = fileURLToPath(new URL('..', import.meta.url))

function read(name) {
  return readFileSync(path.join(root, name), 'utf8')
}

const packedNames = [
  'README.md',
  'package.json',
  'bin/ernaehrung.mjs',
  'scripts/cli.mjs',
  'scripts/server.mjs',
  'scripts/tagebuch-api.mjs',
  'scripts/tls-cert.mjs',
]

describe('packed files', () => {
  it('packs the built app and leaves instruction files out', () => {
    const raw = execFileSync('npm', ['pack', '--dry-run', '--ignore-scripts', '--json'], {
      cwd: root,
      encoding: 'utf8',
    })
    const files = JSON.parse(raw)[0].files.map((file) => file.path)
    for (const name of packedNames) expect(files, name).toContain(name)
    for (const file of files) {
      expect(file, file).toMatch(/^(README\.md|package\.json|bin\/ernaehrung\.mjs|scripts\/(cli|server|tagebuch-api|tls-cert)\.mjs|dist\/)/)
      expect(file, file).not.toMatch(/^(AGENTS\.md|docs\/|src\/|data\/|artifact\/|\.claude\/|\.github\/)/)
    }
  })
})

describe('ignore files', () => {
  it('keeps instruction and private files out of the package and the image', () => {
    for (const name of ['.npmignore', '.containerignore']) {
      const source = read(name)
      expect(source, name).toContain('.claude/')
      expect(source, name).toContain('AGENTS.md')
      expect(source, name).toContain('docs/')
      expect(source, name).toContain('data/')
    }
    expect(read('.gitignore')).toContain('.claude/')
    expect(read('.gitignore')).not.toContain('docs/')
    const image = read('Containerfile')
    expect(image).not.toContain('AGENTS.md')
    expect(image).not.toContain('docs/')
    expect(image).not.toContain('.claude')
  })
})
