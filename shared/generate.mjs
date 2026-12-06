import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(fileURLToPath(new URL('..', import.meta.url)))
// The tools come from the node_modules of the repository root, or of client/ with its own lock file.
const toolDir = createRequire(import.meta.url).resolve('openapi-typescript/package.json', {
  paths: [root, path.join(root, 'client')],
})
const cli = path.join(path.dirname(toolDir), 'bin/cli.js')
const args = [
  path.join(root, 'shared/openapi.json'),
  '--output',
  path.join(root, 'shared/types.ts'),
  '--root-types',
  '--root-types-no-schema-prefix',
  '--root-types-keep-casing',
]
if (process.argv.includes('--check')) args.push('--check')

execFileSync(process.execPath, [cli, ...args], { stdio: 'inherit' })
