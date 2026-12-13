import { sequence, type Handle } from '@sveltejs/kit/hooks';
import { building } from '$app/env';
import { auth } from '#lib/server/auth/index.ts';
import { getUserRoles } from '#lib/server/auth/roles.ts';
import { controlDb } from '#lib/server/db/control/client.ts';
import { sanitizeErrorForLog } from '#lib/server/logging/sanitize.ts';
import { svelteKitHandler } from 'better-auth/svelte-kit';
import { getTextDirection } from '#lib/paraglide/runtime.js';
import { paraglideMiddleware } from '#lib/paraglide/server.js';

function decodePercentRun(run: string): string {
  try {
    return decodeURIComponent(run);
  } catch {
    return run.replace(/%[0-7][0-9A-Fa-f]/g, (byte) =>
      String.fromCharCode(Number.parseInt(byte.slice(1), 16)),
    );
  }
}

function normalizeAuthPathname(pathname: string): string {
  const withoutQuery = pathname.split(/[?#]/, 1)[0] ?? '';
  let decoded = withoutQuery;
  for (let pass = 0; pass < 3; pass += 1) {
    if (!decoded.includes('%')) {
      break;
    }
    const next = decoded.replace(/(?:%[0-9A-Fa-f]{2})+/g, decodePercentRun);
    if (next === decoded) {
      break;
    }
    decoded = next;
  }

  const segments = decoded.replace(/\\/g, '/').split('/');
  const resolved: string[] = [];
  for (const rawSegment of segments) {
    const segment = rawSegment.trim();
    if (segment === '' || segment === '.') {
      continue;
    }
    if (segment === '..') {
      resolved.pop();
      continue;
    }
    resolved.push(segment.toLowerCase());
  }

  return `/${resolved.join('/')}`;
}

/**
 * Returns true when an incoming HTTP request targets Better Auth's public API
 * namespace. All authentication flows execute in-process via SvelteKit server
 * actions rather than direct HTTP calls to /api/auth.
 */
export function isBlockedAuthApiRequest(pathname: string, method = ''): boolean {
  void method;
  const normalizedPath = normalizeAuthPathname(pathname);
  return normalizedPath === '/api/auth' || normalizedPath.startsWith('/api/auth/');
}

const handleParaglide: Handle = ({ event, resolve }) =>
  paraglideMiddleware(event.request, ({ request, locale }) =>
    resolve(
      { ...event, request },
      {
        transformPageChunk: ({ html }) =>
          html
            .replace('%paraglide.lang%', locale)
            .replace('%paraglide.dir%', getTextDirection(locale)),
      },
    ),
  );

const handleBetterAuth: Handle = async ({ event, resolve }) => {
  if (isBlockedAuthApiRequest(event.url.pathname, event.request.method)) {
    return Response.json(
      { error: 'Forbidden' },
      {
        status: 403,
        headers: {
          'Cache-Control': 'no-store',
        },
      },
    );
  }

  event.locals.roles = [];

  try {
    const session = await auth.api.getSession({ headers: event.request.headers });

    if (session) {
      event.locals.session = session.session;
      event.locals.user = session.user;
      event.locals.roles = await getUserRoles(controlDb, session.user.id);
    }
  } catch (error) {
    event.locals.roles = [];
    console.warn(
      '[Better Auth] Database appears offline. Serving page without an active session.',
      sanitizeErrorForLog(error),
    );
  }

  return svelteKitHandler({ event, resolve, auth, building });
};

export const handle: Handle = sequence(handleParaglide, handleBetterAuth);
