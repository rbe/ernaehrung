import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

// The tests of the client run with the node_modules of client/ only. The
// server and shared files that they import sit outside client/, so their
// bare imports resolve here.
const clientDir = path.resolve(fileURLToPath(new URL('.', import.meta.url)))
const fromClient = createRequire(path.join(clientDir, 'package.json'))
const packageDir = (name) => path.dirname(fromClient.resolve(`${name}/package.json`))

export default defineConfig({
  resolve: { alias: { ajv: packageDir('ajv') } },
  test: {
    environment: 'node',
    include: ['shared/**/*.test.mjs', 'client/**/*.test.mjs'],
  },
})
