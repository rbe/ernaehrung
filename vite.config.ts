import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { plannerFolder } from './server/planer/files.mjs'
import { createPlanner, isPlannerPath } from './server/planer/planner-api.mjs'
import { handleTagebuchApi, store } from './server/tagebuch-api.mjs'

const planner = createPlanner(plannerFolder(store.file))

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'local-api',
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          const pathname = req.url?.split('?')[0]
          if (pathname === '/api/tagebuch') handleTagebuchApi(req, res)
          else if (pathname && isPlannerPath(pathname)) planner.handle(req, res)
          else next()
        })
      },
    },
  ],
  server: {
    host: '127.0.0.1',
    port: 5174,
    strictPort: true,
    watch: {
      ignored: ['**/data/**'],
    },
  },
  test: {
    environment: 'node',
    include: [
      'src/**/*.test.ts',
      'src/**/*.test.tsx',
      'scripts/**/*.test.mjs',
      'server/**/*.test.mjs',
      'shared/**/*.test.mjs',
      'client/**/*.test.mjs',
    ],
    // The design package ships TypeScript sources, which Node cannot load by itself.
    server: { deps: { inline: ['@rbe/orgme-ui'] } },
    reporters: ['default', 'json'],
    outputFile: {
      json: 'build/test-results.json',
    },
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      reportsDirectory: 'build/coverage',
    },
  },
})
