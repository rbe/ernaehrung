import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { handleTagebuchApi } from './server/tagebuch-api.mjs'

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'local-tagebuch-api',
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          const pathname = req.url?.split('?')[0]
          if (pathname !== '/api/tagebuch') {
            next()
            return
          }
          handleTagebuchApi(req, res)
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
      'scripts/**/*.test.mjs',
      'server/**/*.test.mjs',
      'shared/**/*.test.mjs',
      'client/**/*.test.mjs',
    ],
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
