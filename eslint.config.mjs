// ESLint is the one linter, also for TypeScript. This is the flat config
// for the ES modules of the server, the scripts, and the React UI.
import js from '@eslint/js'
import globals from 'globals'
import tseslint from 'typescript-eslint'

export default [
  {
    ignores: [
      '.claude/',
      'apm_modules/',
      'build/',
      'coverage/',
      'dist/',
      'client/dist/',
      'data/',
      'artifact/',
      'shared/types.ts',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  { languageOptions: { globals: { ...globals.node } } },
  { files: ['src/**/*.{ts,tsx}'], languageOptions: { globals: { ...globals.browser } } },
]
