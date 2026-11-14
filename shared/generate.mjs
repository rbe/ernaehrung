import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(fileURLToPath(new URL('..', import.meta.url)))
const cli = path.join(root, 'node_modules/openapi-typescript/bin/cli.js')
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
