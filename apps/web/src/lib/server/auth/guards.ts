import { error, redirect } from '@sveltejs/kit';
import type { Session, User } from 'better-auth';
import {
  can,
  hasRole,
  resolvePostAuthRoute,
  type Capability,
  type Role,
} from '#lib/domain/auth/index.ts';

export interface GuardEvent {
  readonly locals: App.Locals;
  readonly url: URL;
}

export interface AuthenticatedContext {
  readonly user: User;
  readonly session: Session;
  readonly roles: readonly Role[];
}

const FORBIDDEN_MESSAGE = 'You do not have permission to access this resource.';

function buildLoginRedirectUrl(url: URL): string {
  const requestedTarget = `${url.pathname}${url.search}`;
  const safeTarget = resolvePostAuthRoute(requestedTarget, '/learn');
  return `/login?redirectTo=${encodeURIComponent(safeTarget)}`;
}

/**
 * Ensures the request has an authenticated Better Auth user and session.
 * Redirects unauthenticated visitors to `/login` with a validated internal `redirectTo`.
 */
export function requireUser(event: GuardEvent): AuthenticatedContext {
  const user = event.locals.user;
  const session = event.locals.session;
  if (!user || !session) {
    redirect(303, buildLoginRedirectUrl(event.url));
  }

  return {
    user,
    session,
    roles: event.locals.roles ?? [],
  };
}

/**
 * Ensures the authenticated user holds a specific role; otherwise returns HTTP 403.
 */
export function requireRole(event: GuardEvent, role: Role): AuthenticatedContext {
  const authContext = requireUser(event);
  if (!hasRole(authContext.roles, role)) {
    error(403, FORBIDDEN_MESSAGE);
  }
  return authContext;
}

/**
 * Ensures the authenticated user holds a specific domain capability; otherwise returns HTTP 403.
 */
export function requireCapability(event: GuardEvent, capability: Capability): AuthenticatedContext {
  const authContext = requireUser(event);
  if (!can(authContext.roles, capability)) {
    error(403, FORBIDDEN_MESSAGE);
  }
  return authContext;
}
