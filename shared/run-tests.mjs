import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

// The tools come from the node_modules of the repository root, or of client/
// with its own lock file. The root config serves the root, the client config the client.
const root = path.resolve(fileURLToPath(new URL('..', import.meta.url)))
const toolPaths = [root, path.join(root, 'client')]
const files = process.argv.slice(2)
if (files.length === 0) {
  console.error('usage: node shared/run-tests.mjs <test-file>...')
  process.exit(1)
}
const config =
  process.cwd() === root ? path.join(root, 'vite.config.ts') : path.join(process.cwd(), 'vitest.config.mjs')

execFileSync(
  process.execPath,
  [
    path.join(
      path.dirname(createRequire(import.meta.url).resolve('vitest/package.json', { paths: toolPaths })),
      'vitest.mjs',
    ),
    'run',
    '--root',
    root,
    '--config',
    config,
    ...files,
  ],
  { cwd: root, stdio: 'inherit' },
)
