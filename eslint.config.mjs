import js from '@eslint/js';
import stylistic from '@stylistic/eslint-plugin';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const namingConventions = [
  { selector: 'default', format: ['camelCase'], leadingUnderscore: 'allow' },
  { selector: 'typeLike', format: ['PascalCase'] },
  { selector: 'function', format: ['camelCase', 'PascalCase'] },
  { selector: 'variable', format: ['camelCase', 'PascalCase', 'UPPER_CASE'] },
  { selector: 'import', format: ['camelCase', 'PascalCase', 'UPPER_CASE'] },
  { selector: 'enumMember', format: ['UPPER_CASE'] },
  { selector: 'property', modifiers: ['requiresQuotes'], format: null },
  // React compound components and component-valued slots use PascalCase.
  { selector: ['property', 'parameter'], filter: { regex: '^[A-Z]', match: true }, format: ['PascalCase'] },
];

export default defineConfig([
  globalIgnores(['node_modules/', 'dist/', 'build/', 'coverage/', '.vite/', 'public/mockServiceWorker.js']),
  {
    files: ['**/*.{js,mjs,cjs,jsx,ts,mts,cts,tsx}'],
    extends: [js.configs.recommended, tseslint.configs.recommended],
    languageOptions: {
      globals: { ...globals.browser, ...globals.node },
    },
    plugins: { '@stylistic': stylistic },
    rules: {
      '@stylistic/indent': ['error', 2, { SwitchCase: 1 }],
      '@stylistic/quotes': ['error', 'single', { avoidEscape: true }],
      '@stylistic/semi': ['error', 'always'],
      '@stylistic/comma-dangle': ['error', 'always-multiline'],
      '@typescript-eslint/naming-convention': ['error', ...namingConventions],
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      'prefer-const': 'error',
      'no-var': 'error',
      eqeqeq: ['error', 'always'],
      'prefer-rest-params': 'error',
      'max-depth': ['error', 4],
      'max-lines-per-function': ['error', {
        max: 80,
        skipBlankLines: true,
        skipComments: true,
      }],
      complexity: ['error', 10],
      'no-empty': ['error', { allowEmptyCatch: false }],
    },
  },
  {
    files: ['**/*.test.{js,mjs,cjs,jsx,ts,mts,cts,tsx}'],
    rules: { 'max-lines-per-function': 'off' },
  },
  {
    files: ['**/*.{ts,mts,cts,tsx}'],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/naming-convention': [
        'error',
        ...namingConventions,
      ],
    },
  },
]);
