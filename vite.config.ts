import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { refuseForeignHost } from './scripts/dev-host.mjs'
import { plannerFolder } from './server/planer/files.mjs'
import { handleDiaryRoute, isDiaryRoute } from './server/diary-routes.mjs'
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
          const isApi =
            pathname === '/api/tagebuch' ||
            (pathname !== undefined && (isDiaryRoute(pathname) || isPlannerPath(pathname)))
          if (!isApi) next()
          else if (refuseForeignHost(req, res)) return
          else if (pathname === '/api/tagebuch') handleTagebuchApi(req, res)
          else if (isDiaryRoute(pathname)) handleDiaryRoute(req, res, store)
          else planner.handle(req, res)
        })
      },
    },
  ],
  server: {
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
    // The two packages ship TypeScript sources, which Node cannot load by itself.
    server: { deps: { inline: ['@rbe/orgme-contract', '@rbe/orgme-ui'] } },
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
