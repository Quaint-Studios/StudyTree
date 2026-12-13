import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { build } from 'vite';

const WRAPPER_MARKER = '// studytree-scheduled-worker-wrapper';

const WEB_ROOT = resolve(import.meta.dirname, '..');
const WORKER_DIR = resolve(WEB_ROOT, '.svelte-kit/cloudflare/worker');
const WORKER_INDEX = resolve(WORKER_DIR, 'index.js');
const FETCH_WORKER = resolve(WORKER_DIR, 'fetch-worker.js');
const SCHEDULED_ENTRY = resolve(WEB_ROOT, 'src/lib/server/retention/scheduled.ts');

async function attachScheduledWorker(): Promise<void> {
  if (!existsSync(WORKER_INDEX)) {
    throw new Error(`Expected adapter-cloudflare worker entry at ${WORKER_INDEX}.`);
  }

  await build({
    configFile: false,
    root: WEB_ROOT,
    logLevel: 'warn',
    resolve: {
      conditions: ['workerd', 'worker', 'browser', 'module', 'import', 'default'],
    },
    ssr: {
      target: 'webworker',
      noExternal: true,
    },
    build: {
      ssr: SCHEDULED_ENTRY,
      outDir: WORKER_DIR,
      emptyOutDir: false,
      minify: false,
      sourcemap: false,
      rolldownOptions: {
        external: ['cloudflare:workers'],
        output: {
          entryFileNames: 'scheduled.js',
          format: 'es',
        },
      },
    },
  });

  const existingIndex = readFileSync(WORKER_INDEX, 'utf8');
  if (!existingIndex.includes(WRAPPER_MARKER)) {
    renameSync(WORKER_INDEX, FETCH_WORKER);
  }

  const wrapperSource = [
    WRAPPER_MARKER,
    "import fetchWorker from './fetch-worker.js';",
    "import { handleScheduledRetention } from './scheduled.js';",
    '',
    'export default {',
    '  fetch(req, env, ctx) {',
    '    return fetchWorker.fetch(req, env, ctx);',
    '  },',
    '  scheduled(controller, env, ctx) {',
    '    ctx.waitUntil(handleScheduledRetention(controller, env));',
    '  },',
    '};',
    '',
  ].join('\n');

  writeFileSync(WORKER_INDEX, wrapperSource, 'utf8');
}

void attachScheduledWorker().catch((err) => {
  console.error('Failed to attach scheduled worker entrypoint.', err);
  process.exitCode = 1;
});
