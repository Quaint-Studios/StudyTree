import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { isAbsolute, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createClient } from '@libsql/client/node';
import { eq, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/libsql';
import type { Browser, BrowserContext, Locator } from 'playwright';
import { PARENTAL_CONSENT_NOTICE_VERSION } from '#lib/domain/family/index.ts';
import { isLocalOrigin } from '#lib/domain/media/press-kit-plan.ts';
import { normalizeOrigin } from '#lib/domain/seo/sitemap.ts';
import { eraseUserAccount } from '#lib/server/auth/roles.ts';
import * as controlSchema from '#lib/server/db/control/schema.ts';
import {
  createLocalTenantDropHandler,
  createTenantDropRouter,
} from '#lib/server/retention/tenant-drop.ts';

const DEFAULT_LOCAL_DATABASE_URL = 'file:local.db';
const DEMO_DISPLAY_NAME = 'Alex Rivera';
const DEMO_FEEDBACK_MESSAGE =
  'Question about Stage 2 fractions: we enjoyed the Stage 1 Subitizing practice and are looking forward to upcoming Stage 2 arithmetic and fractions lessons. Is there a rough preview of which fraction models will come first?';
const TWELVE_HOURS_MS = 12 * 60 * 60 * 1000;

export interface SafeLocalDemoEnvironmentInput {
  readonly origin: string;
  readonly databaseUrl: string | undefined;
  readonly tenantDbDriver?: string | undefined;
  readonly emailDriver?: string | undefined;
}

export interface ValidatedLocalDemoEnvironment {
  readonly origin: string;
  readonly databaseUrl: string;
}

export interface LocalDemoEnvConfig {
  readonly databaseUrl: string;
  readonly tenantDbDriver: string;
  readonly emailDriver: string;
}

export interface ProvisionLocalPressDemoSessionOptions {
  readonly browser: Browser;
  readonly origin: string;
  readonly databaseUrl: string | undefined;
  readonly baseDir?: string;
  readonly tenantDbDriver?: string | undefined;
  readonly emailDriver?: string | undefined;
}

export interface PressDemoSession {
  readonly storageState: Awaited<ReturnType<BrowserContext['storageState']>>;
  readonly userId: string;
  readonly email: string;
  readonly cleanup: () => Promise<void>;
}

function hasControlChars(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || (code >= 0x7f && code <= 0x9f)) {
      return true;
    }
  }
  return false;
}

function hasParentTraversalSegment(pathPart: string): boolean {
  const segments = pathPart.split(/[\\/]+/);
  return segments.some((segment) => segment === '..');
}

function extractSchemeLabel(rawUrl: string): string {
  const colonIdx = rawUrl.indexOf(':');
  if (colonIdx <= 0) {
    return 'unknown';
  }
  return rawUrl.slice(0, colonIdx + 1).toLowerCase();
}

function validateLocalFileDatabaseUrl(rawDatabaseUrl: string | undefined): string {
  if (typeof rawDatabaseUrl !== 'string') {
    throw new Error(
      'Refusing demo account provisioning: DATABASE_URL is missing. Configure a local SQLite file: URL (for example file:local.db).',
    );
  }
  if (hasControlChars(rawDatabaseUrl)) {
    throw new Error(
      'Refusing demo account provisioning: DATABASE_URL contains forbidden control characters.',
    );
  }

  const trimmed = rawDatabaseUrl.trim();
  if (trimmed.length === 0) {
    throw new Error(
      'Refusing demo account provisioning: DATABASE_URL is empty. Configure a local SQLite file: URL (for example file:local.db).',
    );
  }

  if (trimmed.toLowerCase() === ':memory:') {
    throw new Error(
      'Refusing demo account provisioning: in-memory SQLite (:memory:) cannot be shared with the local preview server.',
    );
  }

  if (!trimmed.startsWith('file:')) {
    const scheme = extractSchemeLabel(trimmed);
    throw new Error(
      `Refusing demo account provisioning against non-local database URL (scheme "${scheme}"). Start local preview with a local SQLite file: URL (for example DATABASE_URL="file:local.db").`,
    );
  }

  if (trimmed.includes('#')) {
    throw new Error(
      'Refusing demo account provisioning: DATABASE_URL must not contain URI fragments.',
    );
  }

  const queryIndex = trimmed.indexOf('?');
  const pathSection = queryIndex === -1 ? trimmed : trimmed.slice(0, queryIndex);
  const querySection = queryIndex === -1 ? '' : trimmed.slice(queryIndex + 1);
  if (querySection.length > 0 && /(?:^|&)mode=memory(?:&|$)/i.test(querySection)) {
    throw new Error(
      'Refusing demo account provisioning: in-memory SQLite URI mode=memory is not allowed.',
    );
  }

  const afterScheme = pathSection.slice('file:'.length);
  if (afterScheme.length === 0 || afterScheme.toLowerCase() === ':memory:') {
    throw new Error(
      'Refusing demo account provisioning: DATABASE_URL must point to a concrete local SQLite file path.',
    );
  }

  let decodedRawPath: string;
  try {
    decodedRawPath = decodeURIComponent(afterScheme);
  } catch {
    throw new Error(
      'Refusing demo account provisioning: DATABASE_URL contains invalid percent-encoding.',
    );
  }
  if (hasControlChars(decodedRawPath) || hasParentTraversalSegment(decodedRawPath)) {
    throw new Error(
      'Refusing demo account provisioning: DATABASE_URL must not contain parent directory traversal or control characters.',
    );
  }

  if (afterScheme.startsWith('//')) {
    let parsed: URL;
    try {
      parsed = new URL(pathSection);
    } catch {
      throw new Error(
        'Refusing demo account provisioning: file:// DATABASE_URL is not a valid local file URI.',
      );
    }
    const authority = parsed.hostname.toLowerCase();
    if (parsed.protocol !== 'file:' || (authority !== '' && authority !== 'localhost')) {
      throw new Error(
        `Refusing demo account provisioning: file:// DATABASE_URL authority "${authority}" is not local.`,
      );
    }
    const decodedPath = decodeURIComponent(parsed.pathname);
    const trimmedUriPath = decodedPath.replace(/^\/+/, '').trim();
    if (
      trimmedUriPath.length === 0 ||
      hasControlChars(decodedPath) ||
      hasParentTraversalSegment(decodedPath)
    ) {
      throw new Error(
        'Refusing demo account provisioning: file:// DATABASE_URL must contain a safe local file path.',
      );
    }
    return trimmed;
  }

  return trimmed;
}

/**
 * Hard safety gate ensuring disposable press-kit demo accounts can only ever
 * run against a loopback HTTP(S) origin backed by a local SQLite file database,
 * never against production or remote Turso/Plunk services.
 */
export function assertSafeLocalDemoEnvironment(
  input: SafeLocalDemoEnvironmentInput,
): ValidatedLocalDemoEnvironment {
  if (typeof input.origin !== 'string' || hasControlChars(input.origin)) {
    throw new Error(
      'Refusing demo account provisioning: origin must be a valid local loopback URL without control characters.',
    );
  }
  const trimmedOrigin = input.origin.trim();
  if (!isLocalOrigin(trimmedOrigin)) {
    throw new Error(
      `Refusing demo account provisioning against non-local origin "${trimmedOrigin}". Run against a loopback origin such as http://localhost:4173.`,
    );
  }

  const databaseUrl = validateLocalFileDatabaseUrl(input.databaseUrl);

  if (input.tenantDbDriver !== undefined) {
    if (typeof input.tenantDbDriver !== 'string' || hasControlChars(input.tenantDbDriver)) {
      throw new Error('Refusing demo account provisioning: invalid TENANT_DB_DRIVER value.');
    }
    const normalizedTenantDriver = input.tenantDbDriver.trim().toLowerCase();
    if (normalizedTenantDriver.length > 0 && normalizedTenantDriver !== 'local') {
      throw new Error(
        `Refusing demo account provisioning with TENANT_DB_DRIVER="${normalizedTenantDriver}". Only "local" tenant storage is permitted.`,
      );
    }
  }

  if (input.emailDriver !== undefined) {
    if (typeof input.emailDriver !== 'string' || hasControlChars(input.emailDriver)) {
      throw new Error('Refusing demo account provisioning: invalid EMAIL_DRIVER value.');
    }
    const normalizedEmailDriver = input.emailDriver.trim().toLowerCase();
    if (normalizedEmailDriver.length > 0 && normalizedEmailDriver !== 'mock') {
      throw new Error(
        `Refusing demo account provisioning with EMAIL_DRIVER="${normalizedEmailDriver}". Only "mock" email delivery is permitted.`,
      );
    }
  }

  return {
    origin: normalizeOrigin(trimmedOrigin),
    databaseUrl,
  };
}

function parseDotEnvText(raw: string): Record<string, string> {
  const result: Record<string, string> = {};
  const lines = raw.split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.length === 0 || trimmed.startsWith('#')) {
      continue;
    }
    const withoutExport = trimmed.startsWith('export ')
      ? trimmed.slice('export '.length).trim()
      : trimmed;
    const eqIndex = withoutExport.indexOf('=');
    if (eqIndex <= 0) {
      continue;
    }
    const key = withoutExport.slice(0, eqIndex).trim();
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) {
      continue;
    }
    let value = withoutExport.slice(eqIndex + 1).trim();
    if (value.startsWith('"') || value.startsWith("'")) {
      const quote = value[0];
      const closingIdx = value.indexOf(quote, 1);
      if (closingIdx !== -1) {
        value = value.slice(1, closingIdx);
      }
    } else {
      const commentIdx = value.indexOf(' #');
      if (commentIdx !== -1) {
        value = value.slice(0, commentIdx).trim();
      }
    }
    result[key] = value;
  }
  return result;
}

async function readOptionalEnvFile(filePath: string): Promise<Record<string, string>> {
  try {
    const text = await readFile(filePath, 'utf8');
    return parseDotEnvText(text);
  } catch {
    return {};
  }
}

/**
 * Resolves the local Control DB URL and driver flags following Wrangler dev
 * precedence: explicit process env > .dev.vars > .env > local defaults.
 * Preserves explicit remote URLs without silently substituting local.db so
 * assertSafeLocalDemoEnvironment fails closed on remote misconfiguration.
 */
export async function resolveLocalDemoEnvConfig(
  baseDir: string,
  env: Readonly<Record<string, string | undefined>> = process.env,
): Promise<LocalDemoEnvConfig> {
  const [devVars, dotEnv] = await Promise.all([
    readOptionalEnvFile(resolve(baseDir, '.dev.vars')),
    readOptionalEnvFile(resolve(baseDir, '.env')),
  ]);

  const pick = (key: string): string | undefined => {
    const fromEnv = env[key];
    if (fromEnv !== undefined && fromEnv.trim().length > 0) {
      return fromEnv.trim();
    }
    const fromDevVars = devVars[key];
    if (fromDevVars !== undefined && fromDevVars.trim().length > 0) {
      return fromDevVars.trim();
    }
    const fromDotEnv = dotEnv[key];
    if (fromDotEnv !== undefined && fromDotEnv.trim().length > 0) {
      return fromDotEnv.trim();
    }
    return undefined;
  };

  return {
    databaseUrl: pick('DATABASE_URL') ?? DEFAULT_LOCAL_DATABASE_URL,
    tenantDbDriver: pick('TENANT_DB_DRIVER') ?? 'local',
    emailDriver: pick('EMAIL_DRIVER') ?? 'mock',
  };
}

function resolveLocalSqliteClientUrl(validatedDatabaseUrl: string, baseDir: string): string {
  const queryIndex = validatedDatabaseUrl.indexOf('?');
  const pathSection =
    queryIndex === -1 ? validatedDatabaseUrl : validatedDatabaseUrl.slice(0, queryIndex);
  const querySection = queryIndex === -1 ? '' : validatedDatabaseUrl.slice(queryIndex);

  if (pathSection.startsWith('file://')) {
    return validatedDatabaseUrl;
  }

  const rawPath = pathSection.slice('file:'.length);
  const normalizedBase = resolve(baseDir);
  const resolvedPath = isAbsolute(rawPath) ? resolve(rawPath) : resolve(normalizedBase, rawPath);
  if (!isAbsolute(rawPath)) {
    const rel = relative(normalizedBase, resolvedPath);
    if (rel.startsWith('..') || isAbsolute(rel)) {
      throw new Error(
        `Refusing demo account provisioning: relative DATABASE_URL "${validatedDatabaseUrl}" escapes workspace root.`,
      );
    }
  }
  return `${pathToFileURL(resolvedPath).href}${querySection}`;
}

async function requireVisible(
  locator: Locator,
  label: string,
  timeoutMs = 10_000,
): Promise<Locator> {
  try {
    await locator.waitFor({ state: 'visible', timeout: timeoutMs });
  } catch (error) {
    const detail = error instanceof Error ? error.message.split('\n')[0] : String(error);
    throw new Error(`Demo session setup missing control (${label}): ${detail}`, { cause: error });
  }
  return locator;
}

/**
 * Provisions a disposable zero-PII adult parent account on the local preview
 * server with verified email, active parental consent, two child profiles
 * (Sprout with completed Subitizing progress, Clover unstarted), quick parent
 * check with sibling switching enabled, and one sample feedback thread.
 * Always returns an idempotent cleanup() callback that erases every local
 * control and tenant database record for the account.
 */
export async function provisionLocalPressDemoSession(
  options: ProvisionLocalPressDemoSessionOptions,
): Promise<PressDemoSession> {
  const safeEnv = assertSafeLocalDemoEnvironment({
    origin: options.origin,
    databaseUrl: options.databaseUrl,
    tenantDbDriver: options.tenantDbDriver,
    emailDriver: options.emailDriver,
  });

  const baseDir = resolve(options.baseDir ?? process.cwd());
  const resolvedDbClientUrl = resolveLocalSqliteClientUrl(safeEnv.databaseUrl, baseDir);
  const localTenantsDir = resolve(baseDir, '.local-tenants');

  const nonce = randomBytes(6).toString('hex');
  const email = `alex.demo.${nonce}@example.com`;
  const password = `StDemo!${randomBytes(12).toString('hex')}9a`;

  let createdUserId: string | null = null;
  let cleanedUp = false;

  const cleanup = async (): Promise<void> => {
    if (cleanedUp || !createdUserId) {
      return;
    }
    cleanedUp = true;
    const targetUserId = createdUserId;
    const client = createClient({ url: resolvedDbClientUrl });
    try {
      const db = drizzle(client, { schema: controlSchema });
      const tenantRouter = createTenantDropRouter(
        db,
        createLocalTenantDropHandler({ baseDir: localTenantsDir }),
      );
      const result = await eraseUserAccount(db, tenantRouter, targetUserId);
      if (!result.ok && result.code !== 'USER_NOT_FOUND') {
        throw new Error(
          `Failed erasing disposable demo account (${result.code}): ${result.message}`,
        );
      }
    } finally {
      client.close();
    }
  };

  const context = await options.browser.newContext({
    viewport: { width: 1280, height: 800 },
    colorScheme: 'light',
    reducedMotion: 'reduce',
  });

  try {
    const page = await context.newPage();

    const signupResponse = await page.goto(`${safeEnv.origin}/signup`, {
      waitUntil: 'networkidle',
      timeout: 30_000,
    });
    if (signupResponse && signupResponse.status() >= 400) {
      throw new Error(`HTTP ${signupResponse.status()} loading ${safeEnv.origin}/signup`);
    }

    const adultRadio = await requireVisible(
      page.getByRole('radio', { name: /18 or older/i }).first(),
      'signup 18 or older radio',
    );
    await adultRadio.click();

    await (
      await requireVisible(page.locator('#signup-name'), 'signup display name')
    ).fill(DEMO_DISPLAY_NAME);
    await (await requireVisible(page.locator('#signup-email'), 'signup email')).fill(email);
    await (
      await requireVisible(page.locator('#signup-password'), 'signup password')
    ).fill(password);

    const parentRoleCard = await requireVisible(
      page.getByRole('checkbox', { name: /^Parent\b/i }).first(),
      'signup Parent role checkbox',
    );
    await parentRoleCard.click();

    const termsCheckbox = await requireVisible(
      page.locator('#signup-terms-accepted'),
      'signup terms checkbox',
    );
    await termsCheckbox.check();

    const submitBtn = await requireVisible(
      page.getByRole('button', { name: /^Create Account$/i }).first(),
      'signup submit button',
    );
    await Promise.all([
      page.waitForURL((url) => !url.pathname.startsWith('/signup'), { timeout: 20_000 }),
      submitBtn.click(),
    ]);
    await page.waitForLoadState('networkidle');

    const bootstrapClient = createClient({ url: resolvedDbClientUrl });
    try {
      const db = drizzle(bootstrapClient, { schema: controlSchema });
      const [userRow] = await db
        .select({ id: controlSchema.user.id })
        .from(controlSchema.user)
        .where(sql`lower(trim(${controlSchema.user.email})) = ${email.toLowerCase()}`)
        .limit(1);

      if (!userRow) {
        throw new Error(
          `Demo account "${email}" was not found in local SQLite database (${safeEnv.databaseUrl}). Verify that the local preview server uses the same DATABASE_URL.`,
        );
      }

      createdUserId = userRow.id;
      const now = new Date();

      await db
        .update(controlSchema.user)
        .set({ emailVerified: true, updatedAt: now })
        .where(eq(controlSchema.user.id, createdUserId));

      await db
        .insert(controlSchema.userRole)
        .values({
          userId: createdUserId,
          role: 'parent',
          grantedBy: null,
        })
        .onConflictDoNothing({
          target: [controlSchema.userRole.userId, controlSchema.userRole.role],
        });

      await db
        .insert(controlSchema.parentalConsent)
        .values({
          userId: createdUserId,
          status: 'active',
          noticeVersion: PARENTAL_CONSENT_NOTICE_VERSION,
          tokenHash: null,
          requestedAt: now,
          expiresAt: null,
          confirmedAt: now,
          followUpDueAt: new Date(now.getTime() + TWELVE_HOURS_MS),
          followUpSentAt: now,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: controlSchema.parentalConsent.userId,
          set: {
            status: 'active',
            noticeVersion: PARENTAL_CONSENT_NOTICE_VERSION,
            tokenHash: null,
            expiresAt: null,
            confirmedAt: now,
            followUpDueAt: new Date(now.getTime() + TWELVE_HOURS_MS),
            followUpSentAt: now,
            updatedAt: now,
          },
        });
    } finally {
      bootstrapClient.close();
    }

    const familyResponse = await page.goto(`${safeEnv.origin}/family`, {
      waitUntil: 'networkidle',
      timeout: 30_000,
    });
    if (familyResponse && familyResponse.status() >= 400) {
      throw new Error(`HTTP ${familyResponse.status()} loading ${safeEnv.origin}/family`);
    }
    await requireVisible(
      page.getByText(/Family parental consent is active/i),
      'family active parental consent status',
    );

    const createChildViaUi = async (
      nickname: string,
      iconLabel: string,
      colorLabel: string,
    ): Promise<void> => {
      const addChildBtn = await requireVisible(
        page.getByRole('button', { name: /add child profile/i }).first(),
        `family Add child profile button (${nickname})`,
      );
      await addChildBtn.click();

      const nicknameInput = await requireVisible(
        page.locator('#new-child-nickname'),
        `family child nickname input (${nickname})`,
      );
      await nicknameInput.fill(nickname);

      const iconBtn = await requireVisible(
        page.getByRole('button', { name: new RegExp(`^${iconLabel}$`, 'i') }).first(),
        `family child icon button (${iconLabel})`,
      );
      await iconBtn.click();

      const colorBtn = await requireVisible(
        page.getByRole('button', { name: new RegExp(`^${colorLabel}$`, 'i') }).first(),
        `family child color swatch (${colorLabel})`,
      );
      await colorBtn.click();

      const createBtn = await requireVisible(
        page.getByRole('button', { name: /^Create child profile$/i }).first(),
        `family Create child profile submit (${nickname})`,
      );
      await createBtn.click();

      await requireVisible(
        page.getByRole('button', { name: new RegExp(`Practice as ${nickname}`, 'i') }).first(),
        `family created child card (${nickname})`,
      );
    };

    await createChildViaUi('Sprout', 'Sprout', 'Sage');
    await createChildViaUi('Clover', 'Leaf', 'Sky');

    const mathCheckRadio = await requireVisible(
      page.getByRole('radio', { name: /Quick parent check/i }).first(),
      'family Quick parent check exit lock radio',
    );
    await mathCheckRadio.click();

    const siblingSwitchCheckbox = await requireVisible(
      page.locator('input[name="allowSiblingSwitch"]'),
      'family allowSiblingSwitch checkbox',
    );
    await siblingSwitchCheckbox.check();

    const saveSettingsBtn = await requireVisible(
      page.getByRole('button', { name: /^Save settings$/i }).first(),
      'family Save settings button',
    );
    await saveSettingsBtn.click();
    await requireVisible(
      page.getByText(/Family safety settings updated/i).first(),
      'family settings updated confirmation',
    );

    const practiceSproutBtn = await requireVisible(
      page.getByRole('button', { name: /Practice as Sprout/i }).first(),
      'family Practice as Sprout button',
    );
    await Promise.all([
      page.waitForURL((url) => url.pathname === '/learn', { timeout: 15_000 }),
      practiceSproutBtn.click(),
    ]);
    await requireVisible(
      page.getByText(/Learning as Sprout/i).first(),
      'learn child mode banner for Sprout',
    );

    const progressOutcome = await page.evaluate(async () => {
      const response = await fetch('/learn/progress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lessonId: 'math-s1-01-subitizing',
          completionTier: 'strong',
          practiceMode: 'flash',
        }),
      });
      return { ok: response.ok, status: response.status };
    });
    if (!progressOutcome.ok) {
      throw new Error(
        `Failed seeding Subitizing completion for Sprout (HTTP ${progressOutcome.status}).`,
      );
    }

    const unlockOutcome = await page.evaluate(async () => {
      const challengeRes = await fetch('/family/switch', {
        method: 'GET',
        headers: { Accept: 'application/json' },
      });
      if (!challengeRes.ok) {
        return { ok: false, status: challengeRes.status, step: 'challenge' };
      }
      const challenge = (await challengeRes.json()) as {
        challengeToken?: string;
        a?: number;
        b?: number;
      };
      if (
        typeof challenge.challengeToken !== 'string' ||
        typeof challenge.a !== 'number' ||
        typeof challenge.b !== 'number'
      ) {
        return { ok: false, status: 500, step: 'challenge-payload' };
      }
      const switchRes = await fetch('/family/switch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          target: 'self',
          challengeToken: challenge.challengeToken,
          answer: String(challenge.a * challenge.b),
        }),
      });
      return { ok: switchRes.ok, status: switchRes.status, step: 'unlock' };
    });
    if (!unlockOutcome.ok) {
      throw new Error(
        `Failed returning demo session to Parent mode (${unlockOutcome.step}, HTTP ${unlockOutcome.status}).`,
      );
    }

    const feedbackResponse = await page.goto(`${safeEnv.origin}/feedback`, {
      waitUntil: 'networkidle',
      timeout: 30_000,
    });
    if (feedbackResponse && feedbackResponse.status() >= 400) {
      throw new Error(`HTTP ${feedbackResponse.status()} loading ${safeEnv.origin}/feedback`);
    }

    const curriculumTopicBtn = await requireVisible(
      page.getByRole('button', { name: /^Curriculum idea$/i }).first(),
      'feedback Curriculum idea topic button',
    );
    await curriculumTopicBtn.click();

    const messageTextarea = await requireVisible(
      page.locator('#new-note-body'),
      'feedback message textarea',
    );
    await messageTextarea.fill(DEMO_FEEDBACK_MESSAGE);

    const sendNoteBtn = await requireVisible(
      page.getByRole('button', { name: /^Send note$/i }).first(),
      'feedback Send note button',
    );
    await sendNoteBtn.click();

    await requireVisible(
      page.locator('#thread-view-title'),
      'feedback created thread heading',
      15_000,
    );

    const storageState = await context.storageState();
    return {
      storageState,
      userId: createdUserId,
      email,
      cleanup,
    };
  } catch (error) {
    await cleanup().catch(() => undefined);
    throw error;
  } finally {
    await context.close().catch(() => undefined);
  }
}
