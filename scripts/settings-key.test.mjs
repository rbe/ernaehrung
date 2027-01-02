// id: ADR-2026-12-28-qgc
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

const script = path.resolve(import.meta.dirname, 'settings-key.sh')

// Stand-ins for the programs of the Mac. Each one writes its arguments to calls.
const PROGRAMS = {
  uname: 'echo "${SYSTEM:-Darwin}"',
  sleep: 'exit 0',
  security: `echo "security $*" >> "$ROOT/calls"
if [ "$1" = -i ]; then
  [ -n "\${ITEM_STATUS:-}" ] || sed 's/.* -w //' > "$ROOT/item"
  exit 0
fi
[ -z "\${ITEM_STATUS:-}" ] || exit "$ITEM_STATUS"
[ -f "$ROOT/item" ] || exit 44
cat "$ROOT/item"`,
  podman: `echo "podman $1 $2 $3" >> "$ROOT/calls"
[ -z "\${NO_CONTAINER:-}" ] || exit 125
if [ "$(grep -c podman "$ROOT/calls")" -le "\${STARTING:-0}" ]; then exit 125; fi
cat > "$ROOT/sent"`,
}

let root

beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'foodie key-'))
  for (const [name, text] of Object.entries(PROGRAMS))
    fs.writeFileSync(path.join(root, name), `#!/bin/sh\n${text}\n`, {
      mode: 0o755,
    })
  fs.writeFileSync(path.join(root, 'calls'), '')
})

afterEach(() => fs.rmSync(root, { recursive: true, force: true }))

const textOf = (name) => {
  const file = path.join(root, name)
  return fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null
}

function send(env = {}) {
  const { status, stdout, stderr } = spawnSync('sh', [script, 'foodie-pod-ai'], {
    encoding: 'utf8',
    env: { PATH: `${root}:${process.env.PATH ?? ''}`, ROOT: root, ...env },
  })
  return { status, stdout, stderr }
}

const QUIET = { status: 0, stdout: '', stderr: '' }

describe('the settings key of the Keychain', () => {
  it('is made once and goes to the container', () => {
    expect(send()).toEqual(QUIET)
    const key = textOf('sent')
    expect(key).toMatch(/^[0-9a-f]{64}$/)
    expect(send()).toEqual(QUIET)
    expect(textOf('sent')).toBe(key)
    expect(textOf('calls')?.match(/security -i/g)).toHaveLength(1)
  })

  it('is in no argument of a program', () => {
    send()
    expect(textOf('calls')).not.toContain(textOf('sent'))
  })

  it('waits for a container that is still starting', () => {
    expect(send({ STARTING: '3' })).toEqual(QUIET)
    expect(textOf('sent')).toHaveLength(64)
  })

  it('is not made again when the Keychain is locked, and the start goes on', () => {
    const { status, stdout, stderr } = send({ ITEM_STATUS: '36' })
    expect([status, stdout]).toEqual([0, ''])
    expect(stderr).toContain('status 36')
    expect(textOf('calls')).not.toContain('security -i')
    expect(textOf('sent')).toBeNull()
  })

  it('says when the container does not take it, and the start goes on', () => {
    const { status, stdout, stderr } = send({ NO_CONTAINER: '1' })
    expect([status, stdout]).toEqual([0, ''])
    expect(stderr).toContain('foodie-pod-ai did not take the key')
  })

  it('does nothing on another system', () => {
    expect(send({ SYSTEM: 'Linux' })).toEqual(QUIET)
    expect(textOf('calls')).toBe('')
  })
})
