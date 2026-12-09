import { sequence, type Handle } from '@sveltejs/kit/hooks';
import { building } from '$app/env';
import { auth } from '#lib/server/auth/index.ts';
import { getUserRoles } from '#lib/server/auth/roles.ts';
import { controlDb } from '#lib/server/db/control/client.ts';
import { svelteKitHandler } from 'better-auth/svelte-kit';
import { getTextDirection } from '#lib/paraglide/runtime.js';
import { paraglideMiddleware } from '#lib/paraglide/server.js';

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
      error,
    );
  }

  return svelteKitHandler({ event, resolve, auth, building });
};

export const handle: Handle = sequence(handleParaglide, handleBetterAuth);
