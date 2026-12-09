import { describe, expect, it } from 'vitest';
import type { Session, User } from 'better-auth';
import {
  requireCapability,
  requireRole,
  requireUser,
  type GuardEvent,
} from '#lib/server/auth/guards.ts';
import type { Role } from '#lib/domain/auth/index.ts';

function makeUser(overrides: Partial<User> = {}): User {
  const now = new Date();
  return {
    id: 'usr_01j9x7k0000000000000000001',
    name: 'Alex Rivera',
    email: 'alex@studytree.example',
    emailVerified: false,
    image: null,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function makeSession(userId: string): Session {
  const now = new Date();
  return {
    id: 'ses_01j9x7k0000000000000000001',
    userId,
    token: 'opaque-random-token',
    expiresAt: new Date(now.getTime() + 60_000),
    createdAt: now,
    updatedAt: now,
    ipAddress: null,
    userAgent: null,
  };
}

function makeEvent(options: {
  path?: string;
  authenticated?: boolean;
  roles?: readonly Role[];
}): GuardEvent {
  const user = options.authenticated ? makeUser() : undefined;
  const session = user ? makeSession(user.id) : undefined;
  return {
    url: new URL(`https://studytree.example${options.path ?? '/account'}`),
    locals: {
      user,
      session,
      roles: options.roles ?? [],
    },
  };
}

function catchSvelteKitThrow(fn: () => unknown): {
  status?: number;
  location?: string;
  body?: { message?: string };
} {
  try {
    fn();
    return {};
  } catch (thrown) {
    return thrown as { status?: number; location?: string; body?: { message?: string } };
  }
}

describe('server auth guards', () => {
  it('redirects unauthenticated guests to /login with encoded safe redirectTo', () => {
    const thrown = catchSvelteKitThrow(() =>
      requireUser(makeEvent({ path: '/admin?tab=audit&page=2', authenticated: false })),
    );

    expect(thrown.status).toBe(303);
    expect(thrown.location).toBe('/login?redirectTo=%2Fadmin%3Ftab%3Daudit%26page%3D2');
  });

  it('sanitizes unsafe path targets when building login redirect', () => {
    const event: GuardEvent = {
      url: new URL('https://studytree.example//untrusted.example/steal'),
      locals: { roles: [] },
    };

    const thrown = catchSvelteKitThrow(() => requireUser(event));

    expect(thrown.status).toBe(303);
    expect(thrown.location).toBe('/login?redirectTo=%2Flearn');
  });

  it('returns 403 when an authenticated non-admin requests an admin capability or role', () => {
    const learnerEvent = makeEvent({
      path: '/admin',
      authenticated: true,
      roles: ['learner', 'instructor'],
    });

    const capThrown = catchSvelteKitThrow(() => requireCapability(learnerEvent, 'admin:roles'));
    const roleThrown = catchSvelteKitThrow(() => requireRole(learnerEvent, 'admin'));

    expect(capThrown.status).toBe(403);
    expect(capThrown.body?.message).toContain('permission');
    expect(roleThrown.status).toBe(403);
  });

  it('allows authenticated users holding the required role and capability', () => {
    const adminEvent = makeEvent({
      path: '/admin',
      authenticated: true,
      roles: ['learner', 'admin'],
    });

    const ctx = requireCapability(adminEvent, 'admin:roles');

    expect(ctx.user.email).toBe('alex@studytree.example');
    expect(ctx.roles).toEqual(['learner', 'admin']);
    expect(requireRole(adminEvent, 'admin').user.id).toBe(ctx.user.id);
  });
});
