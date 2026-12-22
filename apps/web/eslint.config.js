import prettier from 'eslint-config-prettier';
import path from 'node:path';
import js from '@eslint/js';
import svelte from 'eslint-plugin-svelte';
import { defineConfig, includeIgnoreFile } from 'eslint/config';
import globals from 'globals';
import ts from 'typescript-eslint';

const gitignorePath = path.resolve(import.meta.dirname, '.gitignore');

export default defineConfig(
  includeIgnoreFile(gitignorePath),
  { ignores: ['**/worker-configuration.d.ts'] },
  js.configs.recommended,
  ts.configs.recommended,
  svelte.configs.recommended,
  prettier,
  svelte.configs.prettier,
  {
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    rules: {
      // typescript-eslint strongly recommend that you do not use the no-undef lint rule on TypeScript projects.
      // see: https://typescript-eslint.io/troubleshooting/faqs/eslint/#i-get-errors-from-the-no-undef-rule-about-global-variables-not-being-defined-even-though-there-are-no-typescript-errors
      'no-undef': 'off',
    },
  },
  {
    files: ['**/*.svelte', '**/*.svelte.ts', '**/*.svelte.js'],
    languageOptions: {
      parserOptions: {
        projectService: true,
        extraFileExtensions: ['.svelte'],
        parser: ts.parser,
      },
    },
  },
  {
    files: [
      'src/hooks.server.ts',
      'src/hooks.universal.ts',
      'src/lib/server/**/*.ts',
      'src/routes/**/*.ts',
    ],
    ignores: ['**/*.spec.ts', '**/*.test.ts', '**/*.e2e.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: 'AwaitExpression:not(:function AwaitExpression)',
          message:
            'Top-level await is disallowed in Cloudflare Worker runtime modules; defer async initialization inside a function.',
        },
        {
          selector: 'ForOfStatement[await=true]:not(:function ForOfStatement)',
          message:
            'Top-level for-await-of is disallowed in Cloudflare Worker runtime modules; move async iteration inside a function.',
        },
        {
          selector: "ImportDeclaration[source.value='@libsql/client/node']",
          message:
            'Static @libsql/client/node imports break Cloudflare Workers; load dynamically only for local file: URLs.',
        },
      ],
    },
  },
  {
    // Override or add rule settings here, such as:
    // 'svelte/button-has-type': 'error'
    rules: {},
  },
);
