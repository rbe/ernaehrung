// id: ADR-0003
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

const script = path.resolve(import.meta.dirname, 'login-service.sh')

/** Writes one line for each call that starts a container. */
const fakePodman = [
  '#!/bin/sh',
  'case "$1 $2" in',
  '  "image exists") test -n "$IMAGE_ID" ;;',
  '  "image inspect") echo "$IMAGE_ID" ;;',
  '  "container inspect") test -n "$RUNNING" && echo "$RUNNING" ;;',
  '  "run -d") echo start >> "$CALLS" ;;',
  '  "run --rm") echo link >> "$CALLS"; echo the-link; exit "${LINK_STATUS:-0}" ;;',
  'esac',
  '',
].join('\n')

let root

beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'foodie login-'))
  fs.writeFileSync(path.join(root, 'podman'), fakePodman, { mode: 0o755 })
})

afterEach(() => {
  fs.rmSync(root, { recursive: true, force: true })
})

function start(env, port = '8446') {
  const calls = path.join(root, 'calls')
  fs.writeFileSync(calls, '')
  const { status, stdout, stderr } = spawnSync('sh', [script, 'foodie', port, '8446'], {
    encoding: 'utf8',
    env: {
      PATH: `${root}:${process.env.PATH ?? ''}`,
      CALLS: calls,
      LOGIN_IMAGE: 'localhost/orgme-login:local',
      LOGIN_STATE_DIR: path.join(root, 'state'),
      IMAGE_ID: 'new',
      RUNNING: '',
      ...env,
    },
  })
  const lines = fs.readFileSync(calls, 'utf8').split('\n').filter(Boolean)
  return { status, stdout, stderr, calls: lines }
}

describe('the login service of make run', () => {
  it('starts, shows its link, and names the folder for foodie', () => {
    expect(start({})).toEqual({
      status: 0,
      stdout: `${path.join(root, 'state/clients/foodie')}\n`,
      stderr: 'the-link\n',
      calls: ['start', 'link'],
    })
    expect(fs.statSync(path.join(root, 'state')).mode & 0o777).toBe(0o700)
  })

  it('keeps running, and starts again only for a newer image', () => {
    expect(start({ RUNNING: 'running new' }).calls).toEqual(['link'])
    expect(start({ RUNNING: 'running old' }).calls).toEqual(['start', 'link'])
  })

  it('starts nothing without the image or on another port', () => {
    const own = { status: 0, stdout: '', stderr: '', calls: [] }
    expect(start({ IMAGE_ID: '' })).toEqual(own)
    expect(start({}, '9444')).toEqual(own)
  })

  it('stops make run when podman does not answer', () => {
    fs.writeFileSync(path.join(root, 'podman'), '#!/bin/sh\nexit 125\n')
    expect(start({}).status).toBe(125)
  })

  it('stops make run when it cannot print a link', () => {
    const failed = start({ LINK_STATUS: '1' })
    expect([failed.status, failed.stdout]).toEqual([1, ''])
  })
})
