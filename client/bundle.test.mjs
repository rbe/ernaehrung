// id: ADR-0007
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { describe, expect, it } from 'vitest'

const root = fileURLToPath(new URL('..', import.meta.url))

describe('client package build', () => {
  it('packs a self-contained typed client', async () => {
    execFileSync(process.execPath, ['client/bundle.mjs'], { cwd: root, stdio: 'pipe' })
    const dts = readFileSync(path.join(root, 'client/dist/index.d.ts'), 'utf8')
    expect(dts).toContain('createClient')
    expect(dts).toContain("from './types.js'")
    expect(dts).not.toContain('validate.mjs')
    expect(readFileSync(path.join(root, 'client/dist/types.d.ts'), 'utf8')).toContain('export type Tagebuch')
    const mod = await import(pathToFileURL(path.join(root, 'client/dist/index.js')).href)
    const client = mod.createClient({
      baseUrl: 'https://diary.example',
      fetch: async () => new Response(JSON.stringify({ nope: true }), { status: 200 }),
    })
    await expect(client.getTagebuch()).rejects.toThrow(/OpenAPI/)
  })
})
