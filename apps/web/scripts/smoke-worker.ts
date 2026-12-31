import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import http from 'node:http';
import net from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

interface SmokeRouteCheck {
  readonly method: 'GET' | 'POST';
  readonly path: string;
  readonly expectedStatus: number;
  readonly expectedLocation?: string;
  readonly body?: string;
  readonly headers?: Readonly<Record<string, string>>;
  readonly requireSecurityHeaders?: boolean;
}

interface HttpProbeResult {
  readonly status: number;
  readonly headers: http.IncomingHttpHeaders;
  readonly body: string;
}

const FATAL_LOG_PATTERNS: readonly RegExp[] = [
  /Error 1101/i,
  /Top-level await/i,
  /Uncaught\s+\w*Error/i,
  /Workers runtime crashed/i,
  /MiniflareCoreError/i,
];

const SMOKE_ROUTES: readonly SmokeRouteCheck[] = [
  { method: 'GET', path: '/', expectedStatus: 200, requireSecurityHeaders: true },
  { method: 'GET', path: '/learn', expectedStatus: 200, requireSecurityHeaders: true },
  { method: 'GET', path: '/learn/math', expectedStatus: 200, requireSecurityHeaders: true },
  {
    method: 'GET',
    path: '/learn/math/subitizing',
    expectedStatus: 200,
    requireSecurityHeaders: true,
  },
  {
    method: 'GET',
    path: '/learn/math/subitizing/flash-and-five-frames',
    expectedStatus: 200,
    requireSecurityHeaders: true,
  },
  {
    method: 'GET',
    path: '/learn/math/subitizing/seeing-five-as-parts',
    expectedStatus: 200,
    requireSecurityHeaders: true,
  },
  {
    method: 'GET',
    path: '/learn/math/subitizing/building-six-to-ten-ten-frame',
    expectedStatus: 200,
    requireSecurityHeaders: true,
  },
  {
    method: 'GET',
    path: '/learn/math/subitizing/parts-that-make-the-same-whole',
    expectedStatus: 200,
    requireSecurityHeaders: true,
  },
  {
    method: 'GET',
    path: '/learn/math/fractions-decimals-percentages',
    expectedStatus: 200,
    requireSecurityHeaders: true,
  },
  {
    method: 'GET',
    path: '/learn/math/fractions-decimals-percentages/more-cuts-make-smaller-pieces',
    expectedStatus: 200,
    requireSecurityHeaders: true,
  },
  {
    method: 'GET',
    path: '/learn/math/fractions-decimals-percentages/fractions-on-the-number-line',
    expectedStatus: 200,
    requireSecurityHeaders: true,
  },
  {
    method: 'GET',
    path: '/learn/math/fractions-decimals-percentages/same-size-different-cuts',
    expectedStatus: 200,
    requireSecurityHeaders: true,
  },
  {
    method: 'GET',
    path: '/learn/math/fractions-decimals-percentages/benchmark-comparing',
    expectedStatus: 200,
    requireSecurityHeaders: true,
  },
  {
    method: 'GET',
    path: '/learn/math/pre-algebra-expressions',
    expectedStatus: 200,
    requireSecurityHeaders: true,
  },
  {
    method: 'GET',
    path: '/learn/math/pre-algebra-expressions/variables-and-structure',
    expectedStatus: 200,
    requireSecurityHeaders: true,
  },
  {
    method: 'GET',
    path: '/learn/math/pre-algebra-expressions/like-terms-and-distributing',
    expectedStatus: 200,
    requireSecurityHeaders: true,
  },
  {
    method: 'GET',
    path: '/learn/math/pre-algebra-expressions/equations-as-balanced-scales',
    expectedStatus: 200,
    requireSecurityHeaders: true,
  },
  {
    method: 'GET',
    path: '/learn/math/pre-algebra-expressions/two-step-equations-undoing',
    expectedStatus: 200,
    requireSecurityHeaders: true,
  },
  { method: 'GET', path: '/press', expectedStatus: 200, requireSecurityHeaders: true },
  { method: 'GET', path: '/press/media', expectedStatus: 200, requireSecurityHeaders: true },
  { method: 'GET', path: '/press/social', expectedStatus: 200, requireSecurityHeaders: true },
  {
    method: 'GET',
    path: '/press?tab=social',
    expectedStatus: 308,
    expectedLocation: '/press/social',
    requireSecurityHeaders: false,
  },
  {
    method: 'GET',
    path: '/press?tab=media',
    expectedStatus: 308,
    expectedLocation: '/press/media',
    requireSecurityHeaders: false,
  },
  { method: 'GET', path: '/login', expectedStatus: 200, requireSecurityHeaders: true },
  { method: 'GET', path: '/signup', expectedStatus: 200, requireSecurityHeaders: true },
  { method: 'GET', path: '/sitemap.xml', expectedStatus: 200, requireSecurityHeaders: false },
  {
    method: 'POST',
    path: '/feedback/unsubscribe/one-click',
    expectedStatus: 400,
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: 'smoke=1',
    requireSecurityHeaders: false,
  },
];

function getAppRoot(): string {
  const scriptDir = dirname(fileURLToPath(import.meta.url));
  return resolve(scriptDir, '..');
}

function getWranglerBin(appRoot: string): string {
  const localBin = join(
    appRoot,
    'node_modules',
    '.bin',
    process.platform === 'win32' ? 'wrangler.cmd' : 'wrangler',
  );
  if (existsSync(localBin)) {
    return localBin;
  }
  return process.platform === 'win32' ? 'wrangler.cmd' : 'wrangler';
}

function spawnWrangler(
  appRoot: string,
  args: readonly string[],
  env: NodeJS.ProcessEnv,
): ChildProcess {
  const bin = getWranglerBin(appRoot);
  if (process.platform === 'win32') {
    return spawn('cmd.exe', ['/d', '/s', '/c', bin, ...args], {
      cwd: appRoot,
      env,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });
  }
  return spawn(bin, args, {
    cwd: appRoot,
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

function getFreePort(): Promise<number> {
  return new Promise((resolvePort, rejectPort) => {
    const server = net.createServer();
    server.unref();
    server.on('error', rejectPort);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      if (!address || typeof address === 'string') {
        server.close(() => rejectPort(new Error('Could not determine ephemeral port.')));
        return;
      }
      const { port } = address;
      server.close((closeErr) => {
        if (closeErr) {
          rejectPort(closeErr);
        } else {
          resolvePort(port);
        }
      });
    });
  });
}

function probeLoopback(
  port: number,
  check: SmokeRouteCheck,
  timeoutMs = 5000,
): Promise<HttpProbeResult> {
  return new Promise((resolveProbe, rejectProbe) => {
    const headers: Record<string, string> = {
      ...(check.headers ?? {}),
    };
    if (check.body !== undefined) {
      headers['content-length'] = String(Buffer.byteLength(check.body, 'utf8'));
    }

    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        path: check.path,
        method: check.method,
        headers,
        timeout: timeoutMs,
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => {
          resolveProbe({
            status: res.statusCode ?? 0,
            headers: res.headers,
            body: Buffer.concat(chunks).toString('utf8'),
          });
        });
      },
    );

    req.on('timeout', () => {
      req.destroy(new Error(`Timed out waiting for ${check.method} ${check.path}`));
    });
    req.on('error', rejectProbe);

    if (check.body !== undefined) {
      req.write(check.body);
    }
    req.end();
  });
}

function terminateProcessTree(child: ChildProcess): void {
  const pid = child.pid;
  if (!pid) return;
  if (process.platform === 'win32') {
    spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], {
      stdio: 'ignore',
      windowsHide: true,
    });
    return;
  }
  try {
    child.kill('SIGTERM');
  } catch {
    // Ignore already-exited processes during teardown.
  }
}

function runDryRunDeploy(appRoot: string, outDir: string, env: NodeJS.ProcessEnv): Promise<void> {
  return new Promise((resolveRun, rejectRun) => {
    const child = spawnWrangler(appRoot, ['deploy', '--dry-run', '--outdir', outDir], env);
    let combined = '';
    child.stdout?.on('data', (chunk: Buffer) => {
      combined += chunk.toString('utf8');
    });
    child.stderr?.on('data', (chunk: Buffer) => {
      combined += chunk.toString('utf8');
    });
    child.on('error', rejectRun);
    child.on('close', (code) => {
      if (code === 0) {
        resolveRun();
      } else {
        rejectRun(
          new Error(`wrangler deploy --dry-run exited with code ${String(code)}:\n${combined}`),
        );
      }
    });
  });
}

function findFatalLogMatch(logText: string): string | null {
  for (const pattern of FATAL_LOG_PATTERNS) {
    const match = pattern.exec(logText);
    if (match) {
      return match[0];
    }
  }
  return null;
}

async function waitForWorkerReady(
  port: number,
  getLogs: () => string,
  hasExited: () => number | null,
  timeoutMs = 30000,
): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const exitCode = hasExited();
    if (exitCode !== null) {
      throw new Error(
        `wrangler dev exited prematurely (code ${exitCode}) before accepting requests:\n${getLogs()}`,
      );
    }
    const fatal = findFatalLogMatch(getLogs());
    if (fatal) {
      throw new Error(`Fatal Worker startup error detected (${fatal}):\n${getLogs()}`);
    }
    try {
      const res = await probeLoopback(
        port,
        { method: 'GET', path: '/', expectedStatus: 200 },
        2000,
      );
      if (res.status > 0) {
        return;
      }
    } catch {
      // Worker is still booting; retry briefly.
    }
    await new Promise((r) => setTimeout(r, 350));
  }
  throw new Error(`Timed out after ${timeoutMs}ms waiting for wrangler dev:\n${getLogs()}`);
}

async function main(): Promise<void> {
  const appRoot = getAppRoot();
  const builtWorkerDir = resolve(appRoot, '.svelte-kit', 'cloudflare');
  if (!existsSync(builtWorkerDir)) {
    throw new Error('Compiled Cloudflare Worker bundle not found. Run "npm run build" first.');
  }

  const dryRunDir = await mkdtemp(join(tmpdir(), 'studytree-worker-smoke-'));
  const childEnv: NodeJS.ProcessEnv = {
    ...process.env,
    WRANGLER_SEND_METRICS: 'false',
    CI: 'true',
  };

  let devChild: ChildProcess | null = null;
  let stopping = false;

  try {
    console.log('1/2 Running wrangler deploy --dry-run...');
    await runDryRunDeploy(appRoot, dryRunDir, childEnv);
    console.log('    wrangler deploy --dry-run passed.');

    const port = await getFreePort();
    console.log(`2/2 Booting compiled Worker in workerd on 127.0.0.1:${port}...`);
    const devArgs = [
      'dev',
      '--port',
      String(port),
      '--ip',
      '127.0.0.1',
      '--local-protocol',
      'http',
      '--var',
      'DATABASE_URL:https://smoke.invalid',
      '--var',
      'DATABASE_AUTH_TOKEN:smoke-placeholder-token',
      '--var',
      'BETTER_AUTH_SECRET:worker-smoke-placeholder-secret-0000000000000000',
      '--var',
      `ORIGIN:http://127.0.0.1:${port}`,
      '--var',
      'EMAIL_DRIVER:mock',
      '--var',
      'TENANT_DB_DRIVER:local',
    ];

    let logs = '';
    let exitCode: number | null = null;

    devChild = spawnWrangler(appRoot, devArgs, childEnv);
    devChild.stdout?.on('data', (chunk: Buffer) => {
      if (!stopping) logs += chunk.toString('utf8');
    });
    devChild.stderr?.on('data', (chunk: Buffer) => {
      if (!stopping) logs += chunk.toString('utf8');
    });
    devChild.on('close', (code) => {
      exitCode = code ?? 0;
    });

    await waitForWorkerReady(
      port,
      () => logs,
      () => exitCode,
    );

    for (const check of SMOKE_ROUTES) {
      const res = await probeLoopback(port, check);
      if (res.status !== check.expectedStatus) {
        throw new Error(
          `${check.method} ${check.path} returned HTTP ${res.status} (expected ${check.expectedStatus}).\nWorker logs:\n${logs}`,
        );
      }
      if (check.expectedLocation !== undefined) {
        const rawLocation = res.headers['location'];
        const actualLocation = Array.isArray(rawLocation) ? rawLocation[0] : rawLocation;
        const matchesLocation =
          actualLocation === check.expectedLocation ||
          actualLocation === `http://127.0.0.1:${port}${check.expectedLocation}`;
        if (!matchesLocation) {
          throw new Error(
            `${check.method} ${check.path} returned Location "${String(actualLocation)}" (expected "${check.expectedLocation}").\nWorker logs:\n${logs}`,
          );
        }
      }
      if (check.requireSecurityHeaders) {
        if (!res.headers['content-security-policy']) {
          throw new Error(`${check.method} ${check.path} missing Content-Security-Policy header.`);
        }
        if (!res.headers['referrer-policy']) {
          throw new Error(`${check.method} ${check.path} missing Referrer-Policy header.`);
        }
      }
      if (res.body.includes('Error 1101')) {
        throw new Error(`${check.method} ${check.path} body contained Cloudflare Error 1101.`);
      }
      console.log(`    OK ${check.method} ${check.path} -> ${res.status}`);
    }

    const fatalAfter = findFatalLogMatch(logs);
    if (fatalAfter) {
      throw new Error(`Fatal Worker log detected during smoke probes (${fatalAfter}):\n${logs}`);
    }

    console.log(
      `Worker smoke test passed (${SMOKE_ROUTES.length}/${SMOKE_ROUTES.length} routes verified in workerd).`,
    );
  } finally {
    stopping = true;
    if (devChild) {
      terminateProcessTree(devChild);
    }
    await rm(dryRunDir, { recursive: true, force: true }).catch(() => undefined);
  }
}

main().catch((error) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`Worker smoke test failed: ${message}`);
  process.exit(1);
});
