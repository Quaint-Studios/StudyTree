import { createClient, type Client } from '@libsql/client/node';
import type { Cookies } from '@sveltejs/kit';
import type { Session, User } from 'better-auth';
import { sql } from 'drizzle-orm';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { isAnalyticsAllowedForPath } from '#lib/domain/analytics/index.ts';
import type { AgeBand, Role } from '#lib/domain/auth/index.ts';
import { MAX_CHILD_PROFILES } from '#lib/domain/family/index.ts';
import { createEntityId } from '#lib/domain/ids/index.ts';
import { DEFAULT_PROGRESS_PROFILE_ID } from '#lib/domain/progress/index.ts';
import {
  CURRENT_TERMS_VERSION,
  getUserProfile,
  upsertLearnerProfile,
  upsertUserProfileOnSignup,
} from '#lib/server/auth/profile.ts';
import { createControlDb, type ControlDb } from '#lib/server/db/control/client.ts';
import { ensureControlSchema } from '#lib/server/db/control/ddl.ts';
import { account, user } from '#lib/server/db/control/schema.ts';
import {
  createLocalTenantDriver,
  createTenantDbRouter,
  type TenantDbDriver,
} from '#lib/server/db/tenant/router.ts';
import type { TransactionalEmailMessage } from '#lib/server/email/index.ts';
import { CHILD_MODE_LOCKED_MESSAGE } from '#lib/server/family/guard.ts';
import {
  ACTIVE_PROFILE_COOKIE,
  MATH_EXIT_CHALLENGE_TTL_MS,
  signActiveProfileCookie,
} from '#lib/server/family/session.ts';
import {
  confirmParentalConsentByToken,
  createChildProfile,
  createOrRefreshPendingParentalConsent,
  getParentalConsent,
  listChildProfiles,
  upsertFamilySettings,
} from '#lib/server/family/store.ts';
import { listAllLessonProgress, recordLessonCompletion } from '#lib/server/progress/store.ts';
import { RATE_LIMIT_POLICIES } from '#lib/server/security/rate-limit.ts';
import {
  _createAccountDeleteAction,
  _createAccountLoad,
  _createAccountResendVerificationAction,
  _createAccountUpdateLayoutAction,
  _createAccountUpdateRolesAction,
} from '../account/+page.server.ts';
import { _createAccountExportHandler } from '../account/export/+server.ts';
import { _createAdminLoad, _createAdminMutateRoleAction } from '../admin/+page.server.ts';
import { _createFamilyActions, _createFamilyLoad } from './+page.server.ts';
import {
  _FAMILY_CONSENT_TOKEN_COOKIE,
  _createFamilyConsentAction,
  _createFamilyConsentLoad,
} from './consent/+page.server.ts';
import { _CHILD_EXPORT_FILENAME, _createChildExportHandler } from './export/[childId]/+server.ts';
import { _createFamilySwitchGetHandler, _createFamilySwitchPostHandler } from './switch/+server.ts';

interface RouteHarness {
  readonly client: Client;
  readonly controlDb: ControlDb;
  readonly driver: TenantDbDriver;
  readonly tenantRouter: ReturnType<typeof createTenantDbRouter>;
  close(): void;
}

const activeHarnesses: RouteHarness[] = [];
const TEST_SECRET = 'test-family-routes-secret-0123456789abcdef';
const TEST_PASSWORD = 'CorrectParentPassword!123';

async function createRouteHarness(): Promise<RouteHarness> {
  const client = createClient({ url: ':memory:' });
  await ensureControlSchema(client);
  const controlDb = createControlDb(client);
  const driver = createLocalTenantDriver({ mode: 'memory' });
  const tenantRouter = createTenantDbRouter({ controlDb, driver });
  const harness: RouteHarness = {
    client,
    controlDb,
    driver,
    tenantRouter,
    close() {
      driver.close?.();
      client.close();
    },
  };
  activeHarnesses.push(harness);
  return harness;
}

function makeCookieJar(initial: Record<string, string> = {}) {
  const store = new Map<string, string>(Object.entries(initial));
  const setCalls: Array<{ name: string; value: string; opts: unknown }> = [];
  const deleteCalls: Array<{ name: string; opts: unknown }> = [];

  const cookies = {
    get: (name: string) => store.get(name),
    set: (name: string, value: string, opts: unknown) => {
      store.set(name, value);
      setCalls.push({ name, value, opts });
    },
    delete: (name: string, opts: unknown) => {
      store.delete(name);
      deleteCalls.push({ name, opts });
    },
  } as unknown as Cookies;

  return { cookies, store, setCalls, deleteCalls };
}

function makeLocals(options: {
  readonly userId: string;
  readonly sessionId?: string;
  readonly name?: string;
  readonly email?: string;
  readonly emailVerified?: boolean;
  readonly roles?: readonly Role[];
}): App.Locals {
  const now = new Date();
  const u: User = {
    id: options.userId,
    name: options.name ?? 'Jordan Parent',
    email: options.email ?? `${options.userId}@studytree.example`,
    emailVerified: options.emailVerified ?? true,
    createdAt: now,
    updatedAt: now,
  };
  const s: Session = {
    id: options.sessionId ?? createEntityId('session'),
    userId: options.userId,
    token: 'test-session-token',
    expiresAt: new Date(now.getTime() + 3_600_000),
    createdAt: now,
    updatedAt: now,
  };
  return {
    user: u,
    session: s,
    roles: options.roles ?? ['learner', 'parent'],
  };
}

async function seedAccount(
  harness: RouteHarness,
  options: {
    readonly ageBand?: AgeBand;
    readonly emailVerified?: boolean;
    readonly roles?: readonly Role[];
    readonly sessionId?: string;
  } = {},
): Promise<{ readonly userId: string; readonly locals: App.Locals }> {
  const userId = createEntityId('user');
  const email = `${userId}@studytree.example`;
  const emailVerified = options.emailVerified ?? true;

  await harness.controlDb.insert(user).values({
    id: userId,
    name: 'Jordan Parent',
    email,
    emailVerified,
  });

  await harness.controlDb.insert(account).values({
    id: createEntityId('account'),
    accountId: userId,
    providerId: 'credential',
    userId,
    password: 'hashed:CorrectParentPassword!123',
  });

  if (options.ageBand) {
    const tenantDb = await harness.tenantRouter.getTenantDb(userId);
    await upsertLearnerProfile(tenantDb, {
      userId,
      ageBand: options.ageBand,
    });
  }

  return {
    userId,
    locals: makeLocals({
      userId,
      email,
      emailVerified,
      roles: options.roles ?? ['learner', 'parent'],
      sessionId: options.sessionId,
    }),
  };
}

async function activateConsentWithChildren(
  harness: RouteHarness,
  userId: string,
  nicknames: readonly string[],
  now: Date = new Date('2026-12-14T10:00:00.000Z'),
) {
  const pending = await createOrRefreshPendingParentalConsent(harness.controlDb, userId, now);
  if (!pending.ok) {
    throw new Error('Failed to create pending consent.');
  }
  const confirmed = await confirmParentalConsentByToken(
    harness.controlDb,
    userId,
    pending.rawToken,
    now,
  );
  if (!confirmed.ok) {
    throw new Error('Failed to confirm consent.');
  }

  const tenantDb = await harness.tenantRouter.getTenantDb(userId);
  const children = [];
  for (let i = 0; i < nicknames.length; i += 1) {
    const res = await createChildProfile(
      tenantDb,
      {
        nickname: nicknames[i]!,
        avatarIcon: i % 2 === 0 ? 'sprout' : 'star',
        avatarColor: i % 2 === 0 ? 'sage' : 'sky',
      },
      new Date(now.getTime() + i * 1000),
    );
    if (!res.ok) {
      throw new Error(`Failed creating child ${nicknames[i]}`);
    }
    children.push(res.child);
  }
  return { tenantDb, children };
}

function makeFormRequest(fields: Record<string, string>, url = 'https://studytree.org/family') {
  const form = new FormData();
  for (const [k, v] of Object.entries(fields)) {
    form.set(k, v);
  }
  return new Request(url, {
    method: 'POST',
    body: form,
  });
}

function makeJsonRequest(payload: unknown, url = 'https://studytree.org/family/switch') {
  return new Request(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

async function catchRedirect(fn: () => Promise<unknown>): Promise<{
  status?: number;
  location?: string;
}> {
  try {
    await fn();
    return {};
  } catch (thrown) {
    return thrown as { status?: number; location?: string };
  }
}

const mockVerifyPassword = async ({ hash, password }: { hash: string; password: string }) =>
  hash === `hashed:${password}`;

afterEach(() => {
  vi.restoreAllMocks();
  while (activeHarnesses.length > 0) {
    activeHarnesses.pop()?.close();
  }
});

describe('analytics route policy for family routes', () => {
  it('hard-blocks analytics on /family and /family/consent', () => {
    expect(isAnalyticsAllowedForPath('/family')).toBe(false);
    expect(isAnalyticsAllowedForPath('/family/consent')).toBe(false);
    expect(isAnalyticsAllowedForPath('/family/export/chd_0123456789abcdef')).toBe(false);
  });
});

describe('/family route gates and full COPPA VPC lifecycle', () => {
  it('enforces guest, minor, non-parent, and locked child gates on GET and POST', async () => {
    const harness = await createRouteHarness();
    const load = _createFamilyLoad({
      controlDb: harness.controlDb,
      tenantRouter: harness.tenantRouter,
      secret: TEST_SECRET,
    });
    const actions = _createFamilyActions({
      controlDb: harness.controlDb,
      tenantRouter: harness.tenantRouter,
      secret: TEST_SECRET,
      verifyPassword: mockVerifyPassword,
    });

    const guestRedirect = await catchRedirect(() =>
      load({
        locals: { user: undefined, session: undefined, roles: [] },
        url: new URL('https://studytree.org/family'),
        cookies: makeCookieJar().cookies,
      }),
    );
    expect(guestRedirect).toEqual({ status: 303, location: '/login?redirectTo=%2Ffamily' });

    const minor = await seedAccount(harness, {
      ageBand: '13_to_17',
      roles: ['learner', 'parent'],
    });
    const minorRedirect = await catchRedirect(() =>
      load({
        locals: minor.locals,
        url: new URL('https://studytree.org/family'),
        cookies: makeCookieJar().cookies,
      }),
    );
    expect(minorRedirect).toEqual({ status: 303, location: '/account' });

    const nonParent = await seedAccount(harness, {
      ageBand: '18_plus',
      roles: ['learner'],
    });
    const nonParentRedirect = await catchRedirect(() =>
      load({
        locals: nonParent.locals,
        url: new URL('https://studytree.org/family'),
        cookies: makeCookieJar().cookies,
      }),
    );
    expect(nonParentRedirect).toEqual({ status: 303, location: '/account' });

    const nonParentPost = await actions.requestConsent({
      locals: nonParent.locals,
      url: new URL('https://studytree.org/family'),
      request: makeFormRequest({ agreed: 'on' }),
      cookies: makeCookieJar().cookies,
    });
    expect(nonParentPost).toMatchObject({ status: 403 });

    const parent = await seedAccount(harness, { ageBand: '18_plus', roles: ['learner', 'parent'] });
    const { children } = await activateConsentWithChildren(harness, parent.userId, ['Mia']);
    const childCookie = await signActiveProfileCookie(
      parent.locals.session!.id,
      children[0]!.id,
      TEST_SECRET,
    );
    const lockedJar = makeCookieJar({ [ACTIVE_PROFILE_COOKIE]: childCookie });

    const lockedGet = await catchRedirect(() =>
      load({
        locals: parent.locals,
        url: new URL('https://studytree.org/family'),
        cookies: lockedJar.cookies,
      }),
    );
    expect(lockedGet).toEqual({ status: 303, location: '/learn' });

    const lockedPost = await actions.updateSettings({
      locals: parent.locals,
      url: new URL('https://studytree.org/family'),
      request: makeFormRequest({ childExitLock: 'none', allowSiblingSwitch: 'off' }),
      cookies: lockedJar.cookies,
    });
    expect(lockedPost).toMatchObject({
      status: 403,
      data: { action: 'updateSettings', error: CHILD_MODE_LOCKED_MESSAGE },
    });
  });

  it('completes unverified block -> requestConsent -> resend -> cancel -> GET-safe consent -> POST confirm -> children -> settings -> revoke', async () => {
    const harness = await createRouteHarness();
    let currentTime = new Date('2026-12-14T09:00:00.000Z');
    const sentEmails: TransactionalEmailMessage[] = [];

    const deps = {
      controlDb: harness.controlDb,
      tenantRouter: harness.tenantRouter,
      secret: TEST_SECRET,
      now: () => currentTime,
      getOrigin: () => 'https://studytree.org',
      sendEmail: async (message: TransactionalEmailMessage) => {
        sentEmails.push(message);
      },
      verifyPassword: mockVerifyPassword,
    };

    const familyLoad = _createFamilyLoad(deps);
    const familyActions = _createFamilyActions(deps);
    const consentLoad = _createFamilyConsentLoad(deps);
    const consentAction = _createFamilyConsentAction(deps);

    const unverified = await seedAccount(harness, {
      ageBand: '18_plus',
      emailVerified: false,
      roles: ['learner', 'parent'],
    });
    const blockedUnverified = await familyActions.requestConsent({
      locals: unverified.locals,
      url: new URL('https://studytree.org/family'),
      request: makeFormRequest({ agreed: 'on' }),
      cookies: makeCookieJar().cookies,
    });
    expect(blockedUnverified).toMatchObject({ status: 400 });

    const parent = await seedAccount(harness, {
      ageBand: '18_plus',
      emailVerified: true,
      roles: ['learner', 'parent'],
    });
    const jar = makeCookieJar();

    const noAgree = await familyActions.requestConsent({
      locals: parent.locals,
      url: new URL('https://studytree.org/family'),
      request: makeFormRequest({}),
      cookies: jar.cookies,
    });
    expect(noAgree).toMatchObject({ status: 400 });

    const requested = await familyActions.requestConsent({
      locals: parent.locals,
      url: new URL('https://studytree.org/family'),
      request: makeFormRequest({ agreed: 'on' }),
      cookies: jar.cookies,
    });
    expect(requested).toMatchObject({ ok: true, action: 'requestConsent' });
    expect(sentEmails).toHaveLength(1);
    expect(sentEmails[0]!.text).toContain('+1 (813) 773-3339');

    currentTime = new Date(currentTime.getTime() + 65_000);
    const resent = await familyActions.resendConsent({
      locals: parent.locals,
      url: new URL('https://studytree.org/family'),
      request: makeFormRequest({}),
      cookies: jar.cookies,
    });
    expect(resent).toMatchObject({ ok: true, action: 'resendConsent' });
    expect(sentEmails).toHaveLength(2);

    const canceled = await familyActions.cancelConsent({
      locals: parent.locals,
      url: new URL('https://studytree.org/family'),
      request: makeFormRequest({}),
      cookies: jar.cookies,
    });
    expect(canceled).toMatchObject({ ok: true, action: 'cancelConsent', canceled: true });
    expect((await getParentalConsent(harness.controlDb, parent.userId)).status).toBe('none');

    currentTime = new Date(currentTime.getTime() + 65_000);
    await familyActions.requestConsent({
      locals: parent.locals,
      url: new URL('https://studytree.org/family'),
      request: makeFormRequest({ agreed: 'on' }),
      cookies: jar.cookies,
    });
    expect(sentEmails).toHaveLength(3);
    const tokenMatch = /\/family\/consent\?token=([0-9a-f]+)/.exec(sentEmails[2]!.text);
    expect(tokenMatch?.[1]).toBeDefined();
    const rawToken = tokenMatch![1]!;

    // Unauthenticated GET with ?token= scrubs the URL into a short-lived cookie before /login redirect.
    const guestConsentJar = makeCookieJar();
    const guestConsentScrub = await catchRedirect(() =>
      consentLoad({
        locals: { user: undefined, session: undefined, roles: [] },
        url: new URL(`https://studytree.org/family/consent?token=${rawToken}`),
        cookies: guestConsentJar.cookies,
        setHeaders: () => {},
      }),
    );
    expect(guestConsentScrub).toEqual({ status: 303, location: '/family/consent' });
    expect(guestConsentJar.store.get(_FAMILY_CONSENT_TOKEN_COOKIE)).toBe(rawToken);
    const guestLoginRedirect = await catchRedirect(() =>
      consentLoad({
        locals: { user: undefined, session: undefined, roles: [] },
        url: new URL('https://studytree.org/family/consent'),
        cookies: guestConsentJar.cookies,
        setHeaders: () => {},
      }),
    );
    expect(guestLoginRedirect).toEqual({
      status: 303,
      location: '/login?redirectTo=%2Ffamily%2Fconsent',
    });

    const consentHeaders: Record<string, string> = {};
    const consentScrub = await catchRedirect(() =>
      consentLoad({
        locals: parent.locals,
        url: new URL(`https://studytree.org/family/consent?token=${rawToken}`),
        cookies: jar.cookies,
        setHeaders: (h) => Object.assign(consentHeaders, h),
      }),
    );
    expect(consentScrub).toEqual({ status: 303, location: '/family/consent' });
    expect(consentHeaders['Cache-Control']).toBe('no-store');
    expect(consentHeaders['Referrer-Policy']).toBe('same-origin');
    expect(jar.store.get(_FAMILY_CONSENT_TOKEN_COOKIE)).toBe(rawToken);
    expect(jar.setCalls[jar.setCalls.length - 1]).toEqual({
      name: _FAMILY_CONSENT_TOKEN_COOKIE,
      value: rawToken,
      opts: {
        path: '/family/consent',
        httpOnly: true,
        sameSite: 'lax',
        secure: true,
        maxAge: 600,
      },
    });

    const cleanConsentHeaders: Record<string, string> = {};
    const consentGet = await consentLoad({
      locals: parent.locals,
      url: new URL('https://studytree.org/family/consent'),
      cookies: jar.cookies,
      setHeaders: (h) => Object.assign(cleanConsentHeaders, h),
    });
    expect(cleanConsentHeaders['Cache-Control']).toBe('no-store');
    expect(cleanConsentHeaders['Referrer-Policy']).toBe('same-origin');
    expect(consentGet).toEqual({
      hasToken: true,
      token: '',
      consentStatus: 'pending',
    });
    expect((await getParentalConsent(harness.controlDb, parent.userId)).status).toBe('pending');

    const badTokenPost = await consentAction({
      locals: parent.locals,
      url: new URL('https://studytree.org/family/consent'),
      request: makeFormRequest({ token: '0'.repeat(64) }),
      cookies: jar.cookies,
    });
    expect(badTokenPost).toMatchObject({ status: 400 });

    const confirmRedirect = await catchRedirect(() =>
      consentAction({
        locals: parent.locals,
        url: new URL('https://studytree.org/family/consent'),
        request: makeFormRequest({ token: '' }),
        cookies: jar.cookies,
      }),
    );
    expect(confirmRedirect).toEqual({ status: 303, location: '/family?consent=confirmed' });
    expect(jar.store.has(_FAMILY_CONSENT_TOKEN_COOKIE)).toBe(false);
    expect((await getParentalConsent(harness.controlDb, parent.userId)).status).toBe('active');

    const replayPost = await consentAction({
      locals: parent.locals,
      url: new URL('https://studytree.org/family/consent'),
      request: makeFormRequest({ token: rawToken }),
      cookies: jar.cookies,
    });
    expect(replayPost).toMatchObject({ status: 400 });

    const createdIds: string[] = [];
    for (let i = 1; i <= MAX_CHILD_PROFILES; i += 1) {
      const created = await familyActions.createChild({
        locals: parent.locals,
        url: new URL('https://studytree.org/family'),
        request: makeFormRequest({
          nickname: `Learner ${i}`,
          avatarIcon: 'sprout',
          avatarColor: 'sage',
        }),
        cookies: jar.cookies,
      });
      expect(created).toMatchObject({ ok: true, action: 'createChild' });
      if ('child' in created && created.child) {
        createdIds.push(created.child.id);
      }
    }
    expect(sentEmails).toHaveLength(3 + MAX_CHILD_PROFILES);

    const seventh = await familyActions.createChild({
      locals: parent.locals,
      url: new URL('https://studytree.org/family'),
      request: makeFormRequest({
        nickname: 'Learner 7',
        avatarIcon: 'star',
        avatarColor: 'sky',
      }),
      cookies: jar.cookies,
    });
    expect(seventh).toMatchObject({ status: 400 });

    const invalidDelete = await familyActions.deleteChild({
      locals: parent.locals,
      url: new URL('https://studytree.org/family'),
      request: makeFormRequest({ childId: 'self' }),
      cookies: jar.cookies,
    });
    expect(invalidDelete).toMatchObject({ status: 400 });

    const missingDelete = await familyActions.deleteChild({
      locals: parent.locals,
      url: new URL('https://studytree.org/family'),
      request: makeFormRequest({ childId: 'chd_0123456789abcdef0123456789abcdef' }),
      cookies: jar.cookies,
    });
    expect(missingDelete).toMatchObject({ status: 404 });

    const deletedOne = await familyActions.deleteChild({
      locals: parent.locals,
      url: new URL('https://studytree.org/family'),
      request: makeFormRequest({ childId: createdIds[0]! }),
      cookies: jar.cookies,
    });
    expect(deletedOne).toMatchObject({
      ok: true,
      action: 'deleteChild',
      deletedChildId: createdIds[0],
    });

    const updatedSettings = await familyActions.updateSettings({
      locals: parent.locals,
      url: new URL('https://studytree.org/family'),
      request: makeFormRequest({ childExitLock: 'math_check', allowSiblingSwitch: 'on' }),
      cookies: jar.cookies,
    });
    expect(updatedSettings).toMatchObject({
      ok: true,
      action: 'updateSettings',
      familySettings: { childExitLock: 'math_check', allowSiblingSwitch: true },
    });

    const loadedDashboard = await familyLoad({
      locals: parent.locals,
      url: new URL('https://studytree.org/family?consent=confirmed'),
      cookies: jar.cookies,
    });
    expect(loadedDashboard.consentConfirmedBanner).toBe(true);
    expect(loadedDashboard.children).toHaveLength(MAX_CHILD_PROFILES - 1);
    expect(loadedDashboard.familySettings).toEqual({
      childExitLock: 'math_check',
      allowSiblingSwitch: true,
    });

    const tenantDb = await harness.tenantRouter.getTenantDb(parent.userId);
    await recordLessonCompletion(
      tenantDb,
      { lessonId: 'math-s1-01-subitizing', completionTier: 'strong', practiceMode: 'flash' },
      { profileId: DEFAULT_PROGRESS_PROFILE_ID, now: currentTime },
    );
    await recordLessonCompletion(
      tenantDb,
      { lessonId: 'math-s1-01-subitizing', completionTier: 'growing', practiceMode: 'steady' },
      { profileId: createdIds[1]!, now: currentTime },
    );

    const wrongPwdRevoke = await familyActions.revokeConsent({
      locals: parent.locals,
      url: new URL('https://studytree.org/family'),
      request: makeFormRequest({ password: 'WrongPassword!' }),
      cookies: jar.cookies,
    });
    expect(wrongPwdRevoke).toMatchObject({ status: 401 });

    const revoked = await familyActions.revokeConsent({
      locals: parent.locals,
      url: new URL('https://studytree.org/family'),
      request: makeFormRequest({ password: TEST_PASSWORD }),
      cookies: jar.cookies,
    });
    expect(revoked).toMatchObject({
      ok: true,
      action: 'revokeConsent',
      consentRevoked: true,
      childrenDeleted: MAX_CHILD_PROFILES - 1,
      progressDeleted: 1,
    });
    expect(await listChildProfiles(tenantDb)).toEqual([]);
    const remainingProgress = await listAllLessonProgress(tenantDb);
    expect(remainingProgress).toHaveLength(1);
    expect(remainingProgress[0]?.profileId).toBe(DEFAULT_PROGRESS_PROFILE_ID);
  });
});

describe('/family/switch red-team lock, sibling switching, preview safety, and rate limits', () => {
  it('enforces sibling switching off vs on, password and math_check unlocks, and blocks preview abuse in child mode', async () => {
    const harness = await createRouteHarness();
    let now = new Date('2026-12-14T13:00:00.000Z');
    const parent = await seedAccount(harness, { ageBand: '18_plus', roles: ['learner', 'parent'] });
    const { tenantDb, children } = await activateConsentWithChildren(
      harness,
      parent.userId,
      ['Mia', 'Leo'],
      now,
    );
    const mia = children[0]!;
    const leo = children[1]!;

    const deps = {
      controlDb: harness.controlDb,
      tenantRouter: harness.tenantRouter,
      secret: TEST_SECRET,
      now: () => now,
      verifyPassword: mockVerifyPassword,
    };
    const getHandler = _createFamilySwitchGetHandler(deps);
    const postHandler = _createFamilySwitchPostHandler(deps);

    const guestGet = await getHandler({ locals: { user: undefined, session: undefined } });
    expect(guestGet.status).toBe(401);

    const jar = makeCookieJar();
    const enterMia = await postHandler({
      locals: parent.locals,
      request: makeJsonRequest({ target: 'child', childId: mia.id }),
      cookies: jar.cookies,
      url: new URL('https://studytree.org/family/switch'),
    });
    expect(enterMia.status).toBe(200);
    expect(jar.store.get(ACTIVE_PROFILE_COOKIE)).toBeDefined();

    const blockedSibling = await postHandler({
      locals: parent.locals,
      request: makeJsonRequest({ target: 'child', childId: leo.id }),
      cookies: jar.cookies,
      url: new URL('https://studytree.org/family/switch'),
    });
    expect(blockedSibling.status).toBe(403);

    const previewAbuse = await postHandler({
      locals: parent.locals,
      request: makeJsonRequest({
        target: 'self',
        preview: true,
        previewLockMode: 'none',
      }),
      cookies: jar.cookies,
      url: new URL('https://studytree.org/family/switch'),
    });
    expect(previewAbuse.status).toBe(403);
    expect(jar.store.get(ACTIVE_PROFILE_COOKIE)).toBeDefined();

    await upsertFamilySettings(
      tenantDb,
      parent.userId,
      { childExitLock: 'password', allowSiblingSwitch: true },
      now,
    );

    const allowedSibling = await postHandler({
      locals: parent.locals,
      request: makeJsonRequest({ target: 'child', childId: leo.id }),
      cookies: jar.cookies,
      url: new URL('https://studytree.org/family/switch'),
    });
    expect(allowedSibling.status).toBe(200);
    expect(await allowedSibling.json()).toMatchObject({
      ok: true,
      mode: 'child',
      child: { id: leo.id },
    });

    const wrongPwdExit = await postHandler({
      locals: parent.locals,
      request: makeJsonRequest({ target: 'self', password: 'WrongPassword!' }),
      cookies: jar.cookies,
      url: new URL('https://studytree.org/family/switch'),
    });
    expect(wrongPwdExit.status).toBe(401);
    expect(jar.store.get(ACTIVE_PROFILE_COOKIE)).toBeDefined();

    const goodPwdExit = await postHandler({
      locals: parent.locals,
      request: makeJsonRequest({ target: 'self', password: TEST_PASSWORD }),
      cookies: jar.cookies,
      url: new URL('https://studytree.org/family/switch'),
    });
    expect(goodPwdExit.status).toBe(200);
    expect(jar.store.get(ACTIVE_PROFILE_COOKIE)).toBeUndefined();

    const safePreview = await postHandler({
      locals: parent.locals,
      request: makeJsonRequest({
        target: 'self',
        preview: true,
        previewLockMode: 'password',
        password: TEST_PASSWORD,
      }),
      cookies: jar.cookies,
      url: new URL('https://studytree.org/family/switch'),
    });
    expect(safePreview.status).toBe(200);
    expect(await safePreview.json()).toEqual({ ok: true, preview: true });

    await upsertFamilySettings(
      tenantDb,
      parent.userId,
      { childExitLock: 'math_check', allowSiblingSwitch: true },
      now,
    );

    await postHandler({
      locals: parent.locals,
      request: makeJsonRequest({ target: 'child', childId: mia.id }),
      cookies: jar.cookies,
      url: new URL('https://studytree.org/family/switch'),
    });

    const challengeResp = await getHandler({ locals: parent.locals });
    expect(challengeResp.status).toBe(200);
    const challenge = (await challengeResp.json()) as {
      challengeToken: string;
      a: number;
      b: number;
    };

    const wrongAnswer = await postHandler({
      locals: parent.locals,
      request: makeJsonRequest({
        target: 'self',
        challengeToken: challenge.challengeToken,
        answer: String(challenge.a * challenge.b + 1),
      }),
      cookies: jar.cookies,
      url: new URL('https://studytree.org/family/switch'),
    });
    expect(wrongAnswer.status).toBe(400);

    const otherSessionLocals = makeLocals({
      userId: parent.userId,
      sessionId: 'sess_different_device',
      roles: ['learner', 'parent'],
    });
    const otherChallengeResp = await getHandler({ locals: otherSessionLocals });
    const otherChallenge = (await otherChallengeResp.json()) as {
      challengeToken: string;
      a: number;
      b: number;
    };

    const wrongSessionAnswer = await postHandler({
      locals: parent.locals,
      request: makeJsonRequest({
        target: 'self',
        challengeToken: otherChallenge.challengeToken,
        answer: String(otherChallenge.a * otherChallenge.b),
      }),
      cookies: jar.cookies,
      url: new URL('https://studytree.org/family/switch'),
    });
    expect(wrongSessionAnswer.status).toBe(400);

    now = new Date(now.getTime() + MATH_EXIT_CHALLENGE_TTL_MS + 1000);
    const expiredAnswer = await postHandler({
      locals: parent.locals,
      request: makeJsonRequest({
        target: 'self',
        challengeToken: challenge.challengeToken,
        answer: String(challenge.a * challenge.b),
      }),
      cookies: jar.cookies,
      url: new URL('https://studytree.org/family/switch'),
    });
    expect(expiredAnswer.status).toBe(400);

    const freshResp = await getHandler({ locals: parent.locals });
    const freshChallenge = (await freshResp.json()) as {
      challengeToken: string;
      a: number;
      b: number;
    };
    const validMathExit = await postHandler({
      locals: parent.locals,
      request: makeJsonRequest({
        target: 'self',
        challengeToken: freshChallenge.challengeToken,
        answer: String(freshChallenge.a * freshChallenge.b),
      }),
      cookies: jar.cookies,
      url: new URL('https://studytree.org/family/switch'),
    });
    expect(validMathExit.status).toBe(200);
    expect(jar.store.get(ACTIVE_PROFILE_COOKIE)).toBeUndefined();
  });

  it('enforces 429 rate-limit and 503 fail-closed outage status on unlock attempts', async () => {
    const harness = await createRouteHarness();
    const now = new Date('2026-12-14T14:00:00.000Z');
    const parent = await seedAccount(harness, { ageBand: '18_plus', roles: ['learner', 'parent'] });
    const { children } = await activateConsentWithChildren(harness, parent.userId, ['Mia'], now);
    const childCookie = await signActiveProfileCookie(
      parent.locals.session!.id,
      children[0]!.id,
      TEST_SECRET,
    );
    const jar = makeCookieJar({ [ACTIVE_PROFILE_COOKIE]: childCookie });

    const handler = _createFamilySwitchPostHandler({
      controlDb: harness.controlDb,
      tenantRouter: harness.tenantRouter,
      secret: TEST_SECRET,
      now: () => now,
      verifyPassword: mockVerifyPassword,
    });

    for (let i = 0; i < RATE_LIMIT_POLICIES.familyUnlock.limit; i += 1) {
      const attempt = await handler({
        locals: parent.locals,
        request: makeJsonRequest({ target: 'self', password: 'WrongPassword!' }),
        cookies: jar.cookies,
        url: new URL('https://studytree.org/family/switch'),
      });
      expect(attempt.status).toBe(401);
    }

    const limited = await handler({
      locals: parent.locals,
      request: makeJsonRequest({ target: 'self', password: TEST_PASSWORD }),
      cookies: jar.cookies,
      url: new URL('https://studytree.org/family/switch'),
    });
    expect(limited.status).toBe(429);
    expect(limited.headers.get('Retry-After')).toBeTruthy();

    const brokenRateLimitDb = {
      insert: () => {
        throw new Error('rate-limit-db-down');
      },
    } as unknown as ControlDb;
    const degradedHandler = _createFamilySwitchPostHandler({
      controlDb: harness.controlDb,
      rateLimitDb: brokenRateLimitDb,
      tenantRouter: harness.tenantRouter,
      secret: TEST_SECRET,
      now: () => now,
      verifyPassword: mockVerifyPassword,
    });
    const degraded = await degradedHandler({
      locals: parent.locals,
      request: makeJsonRequest({ target: 'self', password: TEST_PASSWORD }),
      cookies: jar.cookies,
      url: new URL('https://studytree.org/family/switch'),
    });
    expect(degraded.status).toBe(503);
  });
});

describe('/family/export/[childId] and child-mode blocking on /account, /account/export, and /admin', () => {
  it('serves parent child JSON export with no-store and blocks locked child, invalid ID, and missing child', async () => {
    const harness = await createRouteHarness();
    const now = new Date('2026-12-14T15:00:00.000Z');
    const parent = await seedAccount(harness, { ageBand: '18_plus', roles: ['learner', 'parent'] });
    const { tenantDb, children } = await activateConsentWithChildren(
      harness,
      parent.userId,
      ['Mia', 'Leo'],
      now,
    );
    const mia = children[0]!;
    const leo = children[1]!;

    await recordLessonCompletion(
      tenantDb,
      { lessonId: 'math-s1-01-subitizing', completionTier: 'strong', practiceMode: 'flash' },
      { profileId: mia.id, now },
    );
    await recordLessonCompletion(
      tenantDb,
      { lessonId: 'math-s1-01-subitizing', completionTier: 'growing', practiceMode: 'steady' },
      { profileId: leo.id, now },
    );

    const handler = _createChildExportHandler({
      controlDb: harness.controlDb,
      tenantRouter: harness.tenantRouter,
      secret: TEST_SECRET,
      now: () => now,
    });

    const okResp = await handler({
      locals: parent.locals,
      params: { childId: mia.id },
      cookies: makeCookieJar().cookies,
    });
    expect(okResp.status).toBe(200);
    expect(okResp.headers.get('Cache-Control')).toBe('no-store');
    expect(okResp.headers.get('Content-Disposition')).toBe(
      `attachment; filename="${_CHILD_EXPORT_FILENAME}"`,
    );
    const payload = (await okResp.json()) as {
      child: { id: string; nickname: string };
      lessonProgress: Array<{
        profileId: string;
        lessonId: string;
        bestTier: string;
        lastTier: string;
      }>;
    };
    expect(payload.child.id).toBe(mia.id);
    expect(payload.lessonProgress).toHaveLength(1);
    expect(payload.lessonProgress[0]?.profileId).toBe(mia.id);
    expect(payload.lessonProgress[0]?.lessonId).toBe('math-s1-01-subitizing');

    const invalidResp = await handler({
      locals: parent.locals,
      params: { childId: 'self' },
      cookies: makeCookieJar().cookies,
    });
    expect(invalidResp.status).toBe(400);

    const missingResp = await handler({
      locals: parent.locals,
      params: { childId: 'chd_0123456789abcdef0123456789abcdef' },
      cookies: makeCookieJar().cookies,
    });
    expect(missingResp.status).toBe(404);

    const childCookie = await signActiveProfileCookie(
      parent.locals.session!.id,
      mia.id,
      TEST_SECRET,
    );
    const lockedResp = await handler({
      locals: parent.locals,
      params: { childId: mia.id },
      cookies: makeCookieJar({ [ACTIVE_PROFILE_COOKIE]: childCookie }).cookies,
    });
    expect(lockedResp.status).toBe(403);
    expect(lockedResp.headers.get('Cache-Control')).toBe('no-store');
  });

  it('returns 503 with no-store headers when tenant DB child export throws', async () => {
    const harness = await createRouteHarness();
    const now = new Date('2026-12-14T15:15:00.000Z');
    const parent = await seedAccount(harness, { ageBand: '18_plus', roles: ['learner', 'parent'] });
    const { children } = await activateConsentWithChildren(harness, parent.userId, ['Mia'], now);
    const mia = children[0]!;
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    const failingHandler = _createChildExportHandler({
      controlDb: harness.controlDb,
      tenantRouter: {
        async getExistingTenantDb(): Promise<never> {
          throw new Error('Sensitive DB URL libsql://secret-token@host.turso.io');
        },
        async getTenantDb(): Promise<never> {
          throw new Error('Sensitive DB URL libsql://secret-token@host.turso.io');
        },
      },
      secret: TEST_SECRET,
      now: () => now,
    });

    const outageResp = await failingHandler({
      locals: parent.locals,
      params: { childId: mia.id },
      cookies: makeCookieJar().cookies,
    });
    expect(outageResp.status).toBe(503);
    expect(outageResp.headers.get('Cache-Control')).toBe('no-store');
    expect(outageResp.headers.get('Pragma')).toBe('no-cache');
    expect(outageResp.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(await outageResp.json()).toEqual({
      error: 'Unable to export child profile data right now.',
    });
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(warnSpy.mock.calls[0])).not.toContain('secret-token');
  });

  it('normalizes legacy subitizing progress rows across /family dashboard and /family/export/[childId]', async () => {
    const harness = await createRouteHarness();
    const now = new Date('2026-12-14T15:30:00.000Z');
    const parent = await seedAccount(harness, { ageBand: '18_plus', roles: ['learner', 'parent'] });
    const { tenantDb, children } = await activateConsentWithChildren(
      harness,
      parent.userId,
      ['Leo'],
      now,
    );
    const leo = children[0]!;

    await tenantDb.run(sql`
      INSERT INTO lesson_progress (
        profile_id, lesson_id, status, sessions_completed, best_tier, last_tier, last_mode,
        last_completed_at, created_at, updated_at
      ) VALUES (
        ${leo.id}, 'subitizing', 'completed', 2, 'developing', 'struggle', 'steady',
        ${now.getTime()}, ${now.getTime()}, ${now.getTime()}
      )
    `);

    const familyLoad = _createFamilyLoad({
      controlDb: harness.controlDb,
      tenantRouter: harness.tenantRouter,
      secret: TEST_SECRET,
      now: () => now,
    });
    const dashboard = await familyLoad({
      locals: parent.locals,
      url: new URL('https://studytree.org/family'),
      cookies: makeCookieJar().cookies,
    });
    expect(dashboard.children[0]?.lessonProgressById).toEqual({
      'math-s1-01-subitizing': {
        profileId: leo.id,
        lessonId: 'math-s1-01-subitizing',
        status: 'completed',
        sessionsCompleted: 2,
        bestTier: 'growing',
        lastTier: 'tricky',
        lastMode: 'steady',
        lastCompletedAt: now.toISOString(),
        updatedAt: now.toISOString(),
      },
    });

    const handler = _createChildExportHandler({
      controlDb: harness.controlDb,
      tenantRouter: harness.tenantRouter,
      secret: TEST_SECRET,
      now: () => now,
    });
    const exportResp = await handler({
      locals: parent.locals,
      params: { childId: leo.id },
      cookies: makeCookieJar().cookies,
    });
    expect(exportResp.status).toBe(200);
    const exportPayload = (await exportResp.json()) as {
      lessonProgress: Array<{
        profileId: string;
        lessonId: string;
        status: string;
        sessionsCompleted: number;
        bestTier: string;
        lastTier: string;
      }>;
    };
    expect(exportPayload.lessonProgress).toEqual([
      {
        profileId: leo.id,
        lessonId: 'math-s1-01-subitizing',
        status: 'completed',
        sessionsCompleted: 2,
        bestTier: 'growing',
        lastTier: 'tricky',
        lastMode: 'steady',
        lastCompletedAt: now.toISOString(),
        updatedAt: now.toISOString(),
      },
    ]);
  });

  it('blocks locked child sessions across /account, /account/export, and /admin', async () => {
    const harness = await createRouteHarness();
    const now = new Date('2026-12-14T16:00:00.000Z');
    const adminParent = await seedAccount(harness, {
      ageBand: '18_plus',
      roles: ['learner', 'parent', 'admin'],
    });
    const { children } = await activateConsentWithChildren(
      harness,
      adminParent.userId,
      ['Mia'],
      now,
    );
    const childCookie = await signActiveProfileCookie(
      adminParent.locals.session!.id,
      children[0]!.id,
      TEST_SECRET,
    );
    const lockedJar = makeCookieJar({ [ACTIVE_PROFILE_COOKIE]: childCookie });

    const accountDeps = {
      controlDb: harness.controlDb,
      tenantRouter: harness.tenantRouter,
      secret: TEST_SECRET,
      verifyPassword: mockVerifyPassword,
    };

    const accountGet = await catchRedirect(() =>
      _createAccountLoad(accountDeps)({
        locals: adminParent.locals,
        url: new URL('https://studytree.org/account'),
        cookies: lockedJar.cookies,
      }),
    );
    expect(accountGet).toEqual({ status: 303, location: '/learn' });

    const updateRolesRes = await _createAccountUpdateRolesAction(accountDeps)({
      locals: adminParent.locals,
      url: new URL('https://studytree.org/account'),
      request: makeFormRequest({ parent: 'on' }),
      cookies: lockedJar.cookies,
    });
    expect(updateRolesRes).toMatchObject({
      status: 403,
      data: { roleError: CHILD_MODE_LOCKED_MESSAGE },
    });

    const updateLayoutRes = await _createAccountUpdateLayoutAction(accountDeps)({
      locals: adminParent.locals,
      url: new URL('https://studytree.org/account'),
      request: makeFormRequest({ learnLayout: 'compact' }),
      cookies: lockedJar.cookies,
    });
    expect(updateLayoutRes).toMatchObject({
      status: 403,
      data: { layoutError: CHILD_MODE_LOCKED_MESSAGE },
    });

    const resendRes = await _createAccountResendVerificationAction(accountDeps)({
      locals: adminParent.locals,
      url: new URL('https://studytree.org/account'),
      request: makeFormRequest({}),
      cookies: lockedJar.cookies,
    });
    expect(resendRes).toMatchObject({
      status: 403,
      data: { verifyError: CHILD_MODE_LOCKED_MESSAGE },
    });

    const deleteRes = await _createAccountDeleteAction(accountDeps)({
      locals: adminParent.locals,
      url: new URL('https://studytree.org/account'),
      request: makeFormRequest({ password: TEST_PASSWORD }),
      cookies: lockedJar.cookies,
    });
    expect(deleteRes).toMatchObject({
      status: 403,
      data: { deleteError: CHILD_MODE_LOCKED_MESSAGE },
    });

    const exportRes = await _createAccountExportHandler({
      controlDb: harness.controlDb,
      tenantRouter: harness.tenantRouter,
      secret: TEST_SECRET,
    })({
      locals: adminParent.locals,
      url: new URL('https://studytree.org/account/export'),
      cookies: lockedJar.cookies,
    });
    expect(exportRes.status).toBe(403);
    expect(exportRes.headers.get('Cache-Control')).toBe('no-store');

    const adminDeps = {
      controlDb: harness.controlDb,
      tenantRouter: harness.tenantRouter,
      secret: TEST_SECRET,
    };

    const adminGet = await catchRedirect(() =>
      _createAdminLoad(adminDeps)({
        locals: adminParent.locals,
        url: new URL('https://studytree.org/admin'),
        cookies: lockedJar.cookies,
      }),
    );
    expect(adminGet).toEqual({ status: 303, location: '/learn' });

    const adminPost = await _createAdminMutateRoleAction(adminDeps)({
      locals: adminParent.locals,
      url: new URL('https://studytree.org/admin'),
      request: makeFormRequest({
        targetUserId: adminParent.userId,
        role: 'moderator',
        action: 'grant',
      }),
      cookies: lockedJar.cookies,
    });
    expect(adminPost).toMatchObject({
      status: 403,
      data: { tone: 'error', message: CHILD_MODE_LOCKED_MESSAGE },
    });
  });

  it('supports zero-tenant adult parents across /family, /family/consent, /family/switch, and /family/export without provisioning, and provisions lazily only on valid createChild or updateSettings', async () => {
    const harness = await createRouteHarness();
    let now = new Date('2026-12-20T10:00:00.000Z');
    const sentEmails: TransactionalEmailMessage[] = [];
    const parentId = createEntityId('user');
    const email = `${parentId}@studytree.example`;

    await harness.controlDb.insert(user).values({
      id: parentId,
      name: 'Zero Tenant Parent',
      email,
      emailVerified: true,
    });
    await harness.controlDb.insert(account).values({
      id: createEntityId('account'),
      accountId: parentId,
      providerId: 'credential',
      userId: parentId,
      password: 'hashed:CorrectParentPassword!123',
    });
    await upsertUserProfileOnSignup(harness.controlDb, {
      userId: parentId,
      ageBand: '18_plus',
      learnLayout: 'default',
      termsAcceptedAt: now,
      termsVersion: CURRENT_TERMS_VERSION,
    });

    const provisionSpy = vi.spyOn(harness.tenantRouter, 'getOrProvisionTenantDb');
    const provisionForUserSpy = vi.spyOn(harness.tenantRouter, 'provisionTenantForUser');

    const deps = {
      controlDb: harness.controlDb,
      tenantRouter: harness.tenantRouter,
      secret: TEST_SECRET,
      now: () => now,
      getOrigin: () => 'https://studytree.org',
      sendEmail: async (message: TransactionalEmailMessage) => {
        sentEmails.push(message);
      },
      verifyPassword: mockVerifyPassword,
    };

    const familyLoad = _createFamilyLoad(deps);
    const familyActions = _createFamilyActions(deps);
    const consentLoad = _createFamilyConsentLoad(deps);
    const consentAction = _createFamilyConsentAction(deps);
    const switchPost = _createFamilySwitchPostHandler(deps);
    const childExport = _createChildExportHandler(deps);

    const invalidateSpy = vi.fn();
    const locals = {
      ...makeLocals({ userId: parentId, email, emailVerified: true, roles: ['learner', 'parent'] }),
      invalidateFamilyRequestCache: invalidateSpy,
    };
    const jar = makeCookieJar();

    // Load /family with zero tenant DB -> empty children and default settings, zero provisioning.
    const initialLoad = await familyLoad({
      locals,
      url: new URL('https://studytree.org/family'),
      cookies: jar.cookies,
    });
    expect(initialLoad.children).toEqual([]);
    expect(initialLoad.consent.status).toBe('none');
    expect(provisionSpy).not.toHaveBeenCalled();

    // Unconsented createChild and updateSettings fail 403 without provisioning.
    const unconsentedCreate = await familyActions.createChild({
      locals,
      url: new URL('https://studytree.org/family'),
      request: makeFormRequest({ nickname: 'Mia', avatarIcon: 'sprout', avatarColor: 'sage' }),
      cookies: jar.cookies,
    });
    expect(unconsentedCreate).toMatchObject({ status: 403 });

    const unconsentedSettings = await familyActions.updateSettings({
      locals,
      url: new URL('https://studytree.org/family'),
      request: makeFormRequest({ childExitLock: 'math_check', allowSiblingSwitch: 'on' }),
      cookies: jar.cookies,
    });
    expect(unconsentedSettings).toMatchObject({ status: 403 });
    expect(provisionSpy).not.toHaveBeenCalled();

    // Request + confirm parental consent without provisioning a tenant DB.
    const reqConsent = await familyActions.requestConsent({
      locals,
      url: new URL('https://studytree.org/family'),
      request: makeFormRequest({ agreed: 'on' }),
      cookies: jar.cookies,
    });
    expect(reqConsent).toMatchObject({ ok: true, action: 'requestConsent' });
    const token = /\/family\/consent\?token=([0-9a-f]+)/.exec(sentEmails[0]!.text)![1]!;

    await catchRedirect(() =>
      consentLoad({
        locals,
        url: new URL(`https://studytree.org/family/consent?token=${token}`),
        cookies: jar.cookies,
        setHeaders: () => {},
      }),
    );
    await catchRedirect(() =>
      consentAction({
        locals,
        url: new URL('https://studytree.org/family/consent'),
        request: makeFormRequest({ token: '' }),
        cookies: jar.cookies,
      }),
    );
    expect((await getParentalConsent(harness.controlDb, parentId)).status).toBe('active');
    expect(provisionSpy).not.toHaveBeenCalled();

    // deleteChild, /family/switch child target, and /family/export/[childId] return 404 without provisioning.
    const missingDelete = await familyActions.deleteChild({
      locals,
      url: new URL('https://studytree.org/family'),
      request: makeFormRequest({ childId: 'chd_0123456789abcdef0123456789abcdef' }),
      cookies: jar.cookies,
    });
    expect(missingDelete).toMatchObject({ status: 404 });

    const missingSwitch = await switchPost({
      locals,
      request: makeJsonRequest({
        target: 'child',
        childId: 'chd_0123456789abcdef0123456789abcdef',
      }),
      cookies: jar.cookies,
      url: new URL('https://studytree.org/family/switch'),
    });
    expect(missingSwitch.status).toBe(404);

    const missingExport = await childExport({
      locals,
      params: { childId: 'chd_0123456789abcdef0123456789abcdef' },
      cookies: jar.cookies,
    });
    expect(missingExport.status).toBe(404);

    // Invalid input on createChild and updateSettings fails 400 without provisioning.
    const invalidCreate = await familyActions.createChild({
      locals,
      url: new URL('https://studytree.org/family'),
      request: makeFormRequest({ nickname: '', avatarIcon: 'sprout', avatarColor: 'sage' }),
      cookies: jar.cookies,
    });
    expect(invalidCreate).toMatchObject({ status: 400 });

    const invalidSettings = await familyActions.updateSettings({
      locals,
      url: new URL('https://studytree.org/family'),
      request: makeFormRequest({ childExitLock: 'invalid_mode', allowSiblingSwitch: 'off' }),
      cookies: jar.cookies,
    });
    expect(invalidSettings).toMatchObject({ status: 400 });
    expect(provisionSpy).not.toHaveBeenCalled();

    // revokeConsent on a zero-tenant account deletes Control DB parental_consent without provisioning!
    const zeroTenantRevoke = await familyActions.revokeConsent({
      locals,
      url: new URL('https://studytree.org/family'),
      request: makeFormRequest({ password: TEST_PASSWORD }),
      cookies: jar.cookies,
    });
    expect(zeroTenantRevoke).toMatchObject({
      ok: true,
      action: 'revokeConsent',
      consentRevoked: true,
      childrenDeleted: 0,
      progressDeleted: 0,
    });
    expect((await getParentalConsent(harness.controlDb, parentId)).status).toBe('none');
    expect(provisionSpy).not.toHaveBeenCalled();
    expect(provisionForUserSpy).not.toHaveBeenCalled();
    expect(await harness.tenantRouter.getExistingTenantDb(parentId)).toBeNull();
    expect(invalidateSpy).toHaveBeenCalled();

    // Re-confirm consent, then valid updateSettings lazily provisions the tenant DB.
    now = new Date(now.getTime() + 120_000);
    const pending2 = await createOrRefreshPendingParentalConsent(harness.controlDb, parentId, now);
    expect(pending2.ok).toBe(true);
    if (!pending2.ok) return;
    await confirmParentalConsentByToken(harness.controlDb, parentId, pending2.rawToken, now);

    const savedSettings = await familyActions.updateSettings({
      locals,
      url: new URL('https://studytree.org/family'),
      request: makeFormRequest({ childExitLock: 'math_check', allowSiblingSwitch: 'on' }),
      cookies: jar.cookies,
    });
    expect(savedSettings).toMatchObject({
      ok: true,
      action: 'updateSettings',
      familySettings: { childExitLock: 'math_check', allowSiblingSwitch: true },
    });
    expect(provisionSpy).toHaveBeenCalledTimes(1);
    expect(await harness.tenantRouter.getExistingTenantDb(parentId)).not.toBeNull();

    // Valid createChild works seamlessly on the now-provisioned tenant DB.
    const createdChild = await familyActions.createChild({
      locals,
      url: new URL('https://studytree.org/family'),
      request: makeFormRequest({ nickname: 'Mia', avatarIcon: 'sprout', avatarColor: 'sage' }),
      cookies: jar.cookies,
    });
    expect(createdChild).toMatchObject({ ok: true, action: 'createChild' });

    // Legacy user read-repair verification on /family load.
    const legacyParent = await seedAccount(harness, {
      ageBand: '18_plus',
      roles: ['learner', 'parent'],
    });
    expect(await getUserProfile(harness.controlDb, legacyParent.userId)).toBeNull();
    const legacyLoad = await familyLoad({
      locals: legacyParent.locals,
      url: new URL('https://studytree.org/family'),
      cookies: makeCookieJar().cookies,
    });
    expect(legacyLoad.parentEmail).toContain('@studytree.example');
    expect((await getUserProfile(harness.controlDb, legacyParent.userId))?.ageBand).toBe('18_plus');
  });
});
