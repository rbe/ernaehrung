import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(fileURLToPath(new URL('..', import.meta.url)))
const files = process.argv.slice(2)
if (files.length === 0) {
  console.error('usage: node shared/run-tests.mjs <test-file>...')
  process.exit(1)
}

execFileSync(
  process.execPath,
  [
    path.join(root, 'node_modules/vitest/vitest.mjs'),
    'run',
    '--root',
    root,
    '--config',
    path.join(root, 'vite.config.ts'),
    ...files,
  ],
  { cwd: root, stdio: 'inherit' },
)
