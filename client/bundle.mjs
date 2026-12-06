import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import * as esbuild from 'esbuild'

const clientDir = path.resolve(fileURLToPath(new URL('.', import.meta.url)))
const dist = path.join(clientDir, 'dist')

mkdirSync(dist, { recursive: true })

await esbuild.build({
  entryPoints: [path.join(clientDir, 'src/index.ts')],
  bundle: true,
  platform: 'neutral',
  format: 'esm',
  target: 'es2022',
  outfile: path.join(dist, 'index.js'),
  legalComments: 'none',
  nodePaths: [path.join(clientDir, 'node_modules')],
})

execFileSync(
  process.execPath,
  [createRequire(import.meta.url).resolve('typescript/bin/tsc'), '-p', 'tsconfig.build.json'],
  {
    cwd: clientDir,
    stdio: 'inherit',
  },
)

const built = path.join(dist, '.build/client/src/index.d.ts')
let dts = readFileSync(built, 'utf8')
dts = dts.replace(/from ['"][^'"]*shared\/types\.ts['"]/g, "from './types.js'")
dts = dts.replace(/import\s*\{[^}]*\}\s*from\s*['"][^'"]*validate\.mjs['"];?\n/g, '')
writeFileSync(path.join(dist, 'index.d.ts'), dts)
writeFileSync(path.join(dist, 'types.d.ts'), readFileSync(path.join(dist, '.build/shared/types.d.ts')))
rmSync(path.join(dist, '.build'), { recursive: true, force: true })
