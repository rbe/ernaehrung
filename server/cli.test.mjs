// id: ADR-0001
// id: ADR-0003
// id: ADR-2026-12-25-qth
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { helpText, parseErnaehrungArgs, runErnaehrung } from './cli.mjs'

describe('ernaehrung cli', () => {
  it('defaults to the local diary file', () => {
    expect(parseErnaehrungArgs([], {})).toEqual({
      host: '127.0.0.1',
      port: 4174,
      file: path.resolve('data/tagebuch.json'),
      cert: path.resolve('data/tls/cert.pem'),
      key: path.resolve('data/tls/key.pem'),
      help: false,
    })
    expect(parseErnaehrungArgs(['-h'], {}).help).toBe(true)
    expect(helpText()).toContain('--file')
    expect(helpText()).toContain('--cert')
    expect(helpText()).toContain('self-signed')
  })

  it('lets flags override the environment', () => {
    const options = parseErnaehrungArgs(
      ['--host=0.0.0.0', '--port', '8080', '--file', 'notes.json', '--cert', 'c.pem', '--key=k.pem'],
      {
        PORT: '1',
        ERNAEHRUNG_FILE: 'ignored.json',
        ERNAEHRUNG_TLS_CERT: 'ignored-cert.pem',
        ERNAEHRUNG_TLS_KEY: 'ignored-key.pem',
      },
    )
    expect(options.host).toBe('0.0.0.0')
    expect(options.port).toBe(8080)
    expect(options.file).toBe(path.resolve('notes.json'))
    expect(options.cert).toBe(path.resolve('c.pem'))
    expect(options.key).toBe(path.resolve('k.pem'))
  })

  it('reads PORT and ERNAEHRUNG_FILE', () => {
    const options = parseErnaehrungArgs([], {
      PORT: '9000',
      ERNAEHRUNG_FILE: 'diary.json',
      ERNAEHRUNG_TLS_CERT: 'tls/cert.pem',
      ERNAEHRUNG_TLS_KEY: 'tls/key.pem',
    })
    expect(options.port).toBe(9000)
    expect(options.file).toBe(path.resolve('diary.json'))
    expect(options.cert).toBe(path.resolve('tls/cert.pem'))
    expect(options.key).toBe(path.resolve('tls/key.pem'))
  })

  it('rejects unknown arguments and bad ports', () => {
    expect(() => parseErnaehrungArgs(['--port', 'nope'], {})).toThrow(/Ungültiger Port/)
    expect(() => parseErnaehrungArgs(['--file'], {})).toThrow(/Wert fehlt/)
    expect(() => parseErnaehrungArgs(['--cert'], {})).toThrow(/Wert fehlt/)
    expect(() => parseErnaehrungArgs(['--extra'], {})).toThrow(/Unbekanntes Argument/)
  })

  it('prints help without a production build', () => {
    const result = spawnSync(process.execPath, ['bin/ernaehrung.mjs', '--help'], { encoding: 'utf8' })
    expect(result.status).toBe(0)
    expect(result.stdout).toContain('--file')
  })
})

function freePort() {
  return new Promise((resolve) => {
    const probe = createServer().listen(0, '127.0.0.1', () => {
      const { port } = probe.address()
      probe.close(() => resolve(port))
    })
  })
}

describe('ernaehrung cli and the planner', () => {
  it('names the planner folder in the help', () => {
    expect(helpText()).toContain('planer')
  })

  it('writes the starter profiles at start and prints the planner folder', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'ernaehrung-cli-'))
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})
    let server
    try {
      const argv = ['--port', String(await freePort()), '--file', path.join(dir, 'tagebuch.json')]
      argv.push('--cert', path.join(dir, 'cert.pem'), '--key', path.join(dir, 'key.pem'))
      server = await runErnaehrung({ argv, env: {}, readAsset: () => Buffer.from('x') })
      expect(log.mock.calls.flat()).toContain(`Planer-Ordner ${path.join(dir, 'planer')}`)
      const profiles = JSON.parse(readFileSync(path.join(dir, 'planer', 'profiles.json'), 'utf8'))
      expect(profiles).toHaveLength(4)
    } finally {
      await new Promise((resolve) => (server ? server.close(resolve) : resolve()))
      log.mockRestore()
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('starts without starter profiles and names the planner folder when they cannot be written', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'ernaehrung-cli-'))
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
    let server
    try {
      writeFileSync(path.join(dir, 'planer'), 'a file, so no folder can be made')
      const argv = ['--port', String(await freePort()), '--file', path.join(dir, 'tagebuch.json')]
      argv.push('--cert', path.join(dir, 'cert.pem'), '--key', path.join(dir, 'key.pem'))
      server = await runErnaehrung({ argv, env: {}, readAsset: () => Buffer.from('x') })
      expect(errors.mock.calls.flat().join('\n')).toMatch(
        new RegExp(
          `Planer-Ordner ${path.join(dir, 'planer')} geschrieben \\(E\\w+\\)\\. Der Planer startet ohne sie\\.`,
        ),
      )
    } finally {
      await new Promise((resolve) => (server ? server.close(resolve) : resolve()))
      log.mockRestore()
      errors.mockRestore()
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
