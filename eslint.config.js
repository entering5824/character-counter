import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['audit-report/**', 'dist/**', 'dist-rebuild/**', 'artifacts/**', 'backups/**', '.backups.local/**', 'coverage/**', 'test-results/**', 'playwright-report/**']),
  {
    files: ['frontend/src/features/obs/**/*.{js,jsx}'],
    rules: { complexity: ['warn', 25] },
  },
  {
    files: ['**/*.mjs'],
    languageOptions: {
      ecmaVersion: 'latest',
      globals: globals.node,
      sourceType: 'module',
    },
    rules: {
      'no-unused-vars': ['error', { args: 'all', argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      'no-unreachable': 'error',
      'no-constant-condition': ['error', { checkLoops: false }],
    },
  },
  {
    files: ['**/*.{js,jsx}'],
    extends: [
      js.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
      parserOptions: {
        ecmaVersion: 'latest',
        ecmaFeatures: { jsx: true },
        sourceType: 'module',
      },
    },
    rules: {
      'no-unused-vars': ['error', { varsIgnorePattern: '^[A-Z_]' }],
    },
  },
  {
    files: ['frontend/src/shared/**/*.{js,jsx}'],
    rules: {
      'no-restricted-imports': ['error', {
        patterns: [{
          group: ['**/app/**', '**/features/**', '**/pages/**', '@/app/**', '@/features/**', '@/pages/**'],
          message: 'Shared code must not depend on app, feature, or page modules.',
        }],
      }],
    },
  },
  {
    files: ['frontend/src/pages/**/*.{js,jsx}'],
    rules: {
      'no-restricted-imports': ['error', {
        patterns: [{
          group: ['**/app/**', '**/pages/**', '**/shared/**', '@/app/**', '@/pages/**', '@/shared/**'],
          message: 'Page modules are route adapters and may import feature screens only.',
        }],
      }],
    },
  },
  {
    files: ['frontend/src/features/**/*.{js,jsx}'],
    rules: {
      'no-restricted-imports': ['error', {
        patterns: [{
          group: ['**/app/**', '**/pages/**', '@/app/**', '@/pages/**'],
          message: 'Feature modules must not depend on app routing or page adapters.',
        }],
      }],
    },
  },
])
