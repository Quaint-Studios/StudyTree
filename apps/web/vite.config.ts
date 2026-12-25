import path from 'node:path';
import { paraglideVitePlugin } from '@inlang/paraglide-js';
import { mdsvex } from 'mdsvex';
import { defineConfig } from 'vitest/config';
import { playwright } from '@vitest/browser-playwright';
import adapter from '@sveltejs/adapter-cloudflare';
import { sveltekit } from '@sveltejs/kit/vite';
import { CSP_CONFIG } from './src/lib/server/security/csp.ts';
import { renderMdsvexMath } from './src/lib/server/math/katex.ts';

const curriculumDir = path.resolve(import.meta.dirname, '../../curriculum');

export default defineConfig({
  plugins: [
    mdsvex({ extensions: ['.svx', '.md'], math: renderMdsvexMath }),
    sveltekit({
      compilerOptions: {
        // Force runes mode for the project, except for libraries. Can be removed in svelte 6.
        runes: ({ filename }) =>
          filename.split(/[/\\]/).includes('node_modules') ? undefined : true,
      },
      adapter: adapter(),
      csp: CSP_CONFIG,
      extensions: ['.svelte', '.svx', '.md'],
    }),

    paraglideVitePlugin({
      project: './project.inlang',
      outdir: './src/lib/paraglide',
      emitTsDeclarations: true,
      // Single base locale today: keep locale resolution in memory so Paraglide never
      // writes an undeclared passive cookie on guest or child-directed practice routes.
      strategy: ['globalVariable', 'baseLocale'],
    }),
  ],
  resolve: {
    alias: {
      '@curriculum': curriculumDir,
    },
  },
  server: {
    fs: {
      strict: true,
      allow: [import.meta.dirname, curriculumDir],
    },
  },
  test: {
    expect: { requireAssertions: true },
    projects: [
      {
        extends: './vite.config.ts',
        test: {
          name: 'client',
          browser: {
            enabled: true,
            provider: playwright(),
            instances: [{ browser: 'chromium', headless: true }],
          },
          include: ['src/**/*.svelte.{test,spec}.{js,ts}'],
          exclude: ['src/lib/server/**'],
        },
      },

      {
        extends: './vite.config.ts',
        test: {
          name: 'server',
          environment: 'node',
          include: ['src/**/*.{test,spec}.{js,ts}'],
          exclude: ['src/**/*.svelte.{test,spec}.{js,ts}'],
        },
      },
    ],
  },
});
