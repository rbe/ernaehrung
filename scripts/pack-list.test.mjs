// id: ADR-0001
// id: ADR-0010
import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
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
  'server/cli.mjs',
  'server/server.mjs',
  'server/subsystem.mjs',
  'src/ui/index.ts',
  'server/tagebuch-api.mjs',
  'server/tls-cert.mjs',
  'shared/openapi.json',
  'shared/types.ts',
  'shared/validate.mjs',
]

// Every module of the planner that is not a test or a test helper.
const plannerModules = readdirSync(path.join(root, 'server/planer'))
  .filter((name) => name.endsWith('.mjs') && !name.includes('.test.') && name !== 'test-harness.mjs')
  .map((name) => `server/planer/${name}`)

describe('packed files', () => {
  it('packs the built app and leaves instruction files out', () => {
    const raw = execFileSync('npm', ['pack', '--dry-run', '--ignore-scripts', '--json'], {
      cwd: root,
      encoding: 'utf8',
    })
    const files = JSON.parse(raw)[0].files.map((file) => file.path)
    for (const name of [...packedNames, ...plannerModules]) expect(files, name).toContain(name)
    for (const file of files) {
      expect(file, file).toMatch(
        /^(README\.md|package\.json|bin\/ernaehrung\.mjs|server\/(cli|server|subsystem|tagebuch-api|tls-cert)\.mjs|server\/planer\/[a-z-]+\.mjs|shared\/(openapi\.json|types\.ts|validate\.mjs)|dist\/|src\/)/,
      )
      expect(file, file).not.toMatch(/\.test\.|test-harness/)
      expect(file, file).not.toMatch(
        /^(CLAUDE\.md|apm\.yml|apm\.lock\.yaml|docs\/|client\/|scripts\/|data\/|artifact\/|\.claude\/|\.github\/)/,
      )
    }
  })
})

describe('ignore files', () => {
  it('keeps instruction and private files out of the package and the image', () => {
    for (const name of ['.npmignore', '.containerignore']) {
      const source = read(name)
      expect(source, name).toContain('.claude/')
      expect(source, name).toContain('CLAUDE.md')
      expect(source, name).toContain('apm_modules/')
      expect(source, name).toContain('docs/')
      expect(source, name).toContain('data/')
    }
    expect(read('.gitignore')).not.toMatch(/^\.claude\/?$/m)
    expect(read('.gitignore')).toContain('apm_modules/')
    expect(read('.gitignore')).not.toMatch(/^docs\/?$/m)
    const image = read('Containerfile')
    expect(image).not.toContain('CLAUDE.md')
    expect(image).not.toContain('docs/')
    expect(image).not.toContain('.claude')
  })

  it('stages every module of the planner in the build output of the image', () => {
    // id: ADR-2026-12-25-qth
    const makefile = read('Makefile')
    for (const name of plannerModules) expect(makefile, name).toContain(name)
  })

  it('stages no private or instruction file in the build output of the image', () => {
    const copies = read('Makefile')
      .split('\n')
      .filter((line) => /^\tcp .* build\/dist\//.test(line))
    expect(copies.length).toBeGreaterThan(0)
    for (const line of copies) {
      expect(line).not.toMatch(/(^|[ /])(data|docs|\.claude|CLAUDE\.md|\.env)([ /;]|$)/)
    }
  })
})
