import { and, count, desc, eq, inArray, or, sql, type SQL } from 'drizzle-orm';
import {
  isAdminOnlyRole,
  isRole,
  normalizeRoles,
  type AdminOnlyRole,
  type Role,
} from '#lib/domain/auth/index.ts';
import type { ControlDb } from '#lib/server/db/control/client.ts';
import {
  roleAuditLog,
  user,
  userRole,
  type RoleAuditAction,
} from '#lib/server/db/control/schema.ts';

export const ADMIN_TABS = ['accounts', 'audit'] as const;
export type AdminTab = (typeof ADMIN_TABS)[number];

export const ADMIN_PAGE_SIZES = [10, 25, 50, 100] as const;
export type AdminPageSize = (typeof ADMIN_PAGE_SIZES)[number];

export const DEFAULT_ADMIN_PAGE_SIZE: AdminPageSize = 10;
export const MAX_ADMIN_SEARCH_LENGTH = 120;

export interface AdminListParams {
  readonly tab: AdminTab;
  readonly q: string;
  readonly role: Role | 'all';
  readonly auditRole: AdminOnlyRole | 'all';
  readonly action: RoleAuditAction | 'all';
  readonly page: number;
  readonly pageSize: AdminPageSize;
}

export interface AdminAccountItem {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly roles: readonly Role[];
  readonly lastAuditActor: string | null;
  readonly lastAuditAt: number | null;
}

export interface AdminAccountsPage {
  readonly items: readonly AdminAccountItem[];
  readonly totalCount: number;
  readonly matchingCount: number;
  readonly page: number;
  readonly pageSize: AdminPageSize;
  readonly totalPages: number;
}

export interface AdminAuditItem {
  readonly id: string;
  readonly targetUserId: string | null;
  readonly targetName: string;
  readonly targetEmail: string;
  readonly action: RoleAuditAction;
  readonly role: Role;
  readonly actorLabel: string;
  readonly reason: string | null;
  readonly piiScrubbed: boolean;
  readonly createdAt: number;
}

export interface AdminAuditPage {
  readonly items: readonly AdminAuditItem[];
  readonly totalCount: number;
  readonly matchingCount: number;
  readonly page: number;
  readonly pageSize: AdminPageSize;
  readonly totalPages: number;
}

/**
 * Escapes SQLite LIKE pattern metacharacters (`\`, `%`, `_`) so user search input
 * is always treated as literal text with `ESCAPE '\'`.
 */
export function escapeLikePattern(raw: string): string {
  return raw.replace(/\\/g, '\\\\').replace(/%/g, '\\%').replace(/_/g, '\\_');
}

function parsePageNumber(raw: string | null): number {
  if (!raw) return 1;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < 1) return 1;
  return Math.min(parsed, 1_000_000);
}

function parsePageSize(raw: string | null): AdminPageSize {
  if (!raw) return DEFAULT_ADMIN_PAGE_SIZE;
  const parsed = Number.parseInt(raw, 10);
  if (ADMIN_PAGE_SIZES.includes(parsed as AdminPageSize)) {
    return parsed as AdminPageSize;
  }
  return DEFAULT_ADMIN_PAGE_SIZE;
}

function stripControlChars(value: string): string {
  let result = '';
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code > 0x1f && code !== 0x7f) {
      result += value[i];
    }
  }
  return result;
}

export function parseAdminListParams(searchParams: URLSearchParams): AdminListParams {
  const rawTab = searchParams.get('tab')?.trim().toLowerCase();
  const tab: AdminTab = rawTab === 'audit' ? 'audit' : 'accounts';

  const rawQuery = searchParams.get('q') ?? '';
  const q = stripControlChars(rawQuery).trim().slice(0, MAX_ADMIN_SEARCH_LENGTH);

  const rawRole = searchParams.get('role')?.trim().toLowerCase() ?? 'all';
  const role: Role | 'all' = isRole(rawRole) ? rawRole : 'all';

  const rawAuditRole = searchParams.get('auditRole')?.trim().toLowerCase() ?? rawRole;
  const auditRole: AdminOnlyRole | 'all' = isAdminOnlyRole(rawAuditRole as AdminOnlyRole)
    ? (rawAuditRole as AdminOnlyRole)
    : 'all';

  const rawAction = searchParams.get('action')?.trim().toLowerCase() ?? 'all';
  const action: RoleAuditAction | 'all' =
    rawAction === 'granted' || rawAction === 'revoked' ? rawAction : 'all';

  return {
    tab,
    q,
    role,
    auditRole,
    action,
    page: parsePageNumber(searchParams.get('page')),
    pageSize: parsePageSize(searchParams.get('pageSize')),
  };
}

export async function queryAdminAccounts(
  db: ControlDb,
  params: Pick<AdminListParams, 'q' | 'role' | 'page' | 'pageSize'>,
): Promise<AdminAccountsPage> {
  const [totalRow] = await db.select({ total: count() }).from(user);
  const totalCount = Number(totalRow?.total ?? 0);

  const conditions: SQL[] = [];
  if (params.q.length > 0) {
    const pattern = `%${escapeLikePattern(params.q.toLowerCase())}%`;
    const searchCond = or(
      sql`lower(${user.name}) LIKE ${pattern} ESCAPE '\\'`,
      sql`lower(${user.email}) LIKE ${pattern} ESCAPE '\\'`,
    );
    if (searchCond) conditions.push(searchCond);
  }

  if (params.role !== 'all') {
    const roleSubquery = db
      .select({ userId: userRole.userId })
      .from(userRole)
      .where(eq(userRole.role, params.role));
    conditions.push(inArray(user.id, roleSubquery));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [matchingRow] = await db.select({ total: count() }).from(user).where(whereClause);
  const matchingCount = Number(matchingRow?.total ?? 0);
  const totalPages = Math.max(1, Math.ceil(matchingCount / params.pageSize));
  const page = Math.min(Math.max(1, params.page), totalPages);
  const offset = (page - 1) * params.pageSize;

  if (matchingCount === 0) {
    return {
      items: [],
      totalCount,
      matchingCount: 0,
      page: 1,
      pageSize: params.pageSize,
      totalPages: 1,
    };
  }

  const pageUsers = await db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
    })
    .from(user)
    .where(whereClause)
    .orderBy(desc(user.createdAt), desc(user.id))
    .limit(params.pageSize)
    .offset(offset);

  const userIds = pageUsers.map((row) => row.id);
  const roleRows = await db
    .select({ userId: userRole.userId, role: userRole.role })
    .from(userRole)
    .where(inArray(userRole.userId, userIds));

  const rolesByUser = new Map<string, Role[]>();
  for (const row of roleRows) {
    const existing = rolesByUser.get(row.userId) ?? [];
    existing.push(row.role);
    rolesByUser.set(row.userId, existing);
  }

  const auditRows = await db
    .select({
      targetUserId: roleAuditLog.targetUserId,
      actorLabel: roleAuditLog.actorLabel,
      createdAt: roleAuditLog.createdAt,
      role: roleAuditLog.role,
    })
    .from(roleAuditLog)
    .where(
      and(
        inArray(roleAuditLog.targetUserId, userIds),
        inArray(roleAuditLog.role, ['reviewer', 'moderator', 'admin']),
      ),
    )
    .orderBy(desc(roleAuditLog.createdAt), desc(roleAuditLog.id));

  const latestAuditByUser = new Map<string, { actorLabel: string; createdAt: number }>();
  for (const row of auditRows) {
    if (row.targetUserId && !latestAuditByUser.has(row.targetUserId)) {
      latestAuditByUser.set(row.targetUserId, {
        actorLabel: row.actorLabel,
        createdAt: row.createdAt.getTime(),
      });
    }
  }

  const items: AdminAccountItem[] = pageUsers.map((u) => {
    const audit = latestAuditByUser.get(u.id);
    return {
      id: u.id,
      name: u.name,
      email: u.email,
      roles: normalizeRoles(rolesByUser.get(u.id) ?? []),
      lastAuditActor: audit?.actorLabel ?? null,
      lastAuditAt: audit?.createdAt ?? null,
    };
  });

  return {
    items,
    totalCount,
    matchingCount,
    page,
    pageSize: params.pageSize,
    totalPages,
  };
}

export async function queryAdminAuditLog(
  db: ControlDb,
  params: Pick<AdminListParams, 'q' | 'auditRole' | 'action' | 'page' | 'pageSize'>,
): Promise<AdminAuditPage> {
  const [totalRow] = await db.select({ total: count() }).from(roleAuditLog);
  const totalCount = Number(totalRow?.total ?? 0);

  const conditions: SQL[] = [];
  if (params.action !== 'all') {
    conditions.push(eq(roleAuditLog.action, params.action));
  }
  if (params.auditRole !== 'all') {
    conditions.push(eq(roleAuditLog.role, params.auditRole));
  }
  if (params.q.length > 0) {
    const pattern = `%${escapeLikePattern(params.q.toLowerCase())}%`;
    const searchCond = or(
      sql`lower(${roleAuditLog.targetName}) LIKE ${pattern} ESCAPE '\\'`,
      sql`lower(${roleAuditLog.targetEmail}) LIKE ${pattern} ESCAPE '\\'`,
      sql`lower(${roleAuditLog.actorLabel}) LIKE ${pattern} ESCAPE '\\'`,
      sql`lower(coalesce(${roleAuditLog.reason}, '')) LIKE ${pattern} ESCAPE '\\'`,
    );
    if (searchCond) conditions.push(searchCond);
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [matchingRow] = await db.select({ total: count() }).from(roleAuditLog).where(whereClause);
  const matchingCount = Number(matchingRow?.total ?? 0);
  const totalPages = Math.max(1, Math.ceil(matchingCount / params.pageSize));
  const page = Math.min(Math.max(1, params.page), totalPages);
  const offset = (page - 1) * params.pageSize;

  if (matchingCount === 0) {
    return {
      items: [],
      totalCount,
      matchingCount: 0,
      page: 1,
      pageSize: params.pageSize,
      totalPages: 1,
    };
  }

  const rows = await db
    .select({
      id: roleAuditLog.id,
      targetUserId: roleAuditLog.targetUserId,
      targetName: roleAuditLog.targetName,
      targetEmail: roleAuditLog.targetEmail,
      action: roleAuditLog.action,
      role: roleAuditLog.role,
      actorLabel: roleAuditLog.actorLabel,
      reason: roleAuditLog.reason,
      piiScrubbed: roleAuditLog.piiScrubbed,
      createdAt: roleAuditLog.createdAt,
    })
    .from(roleAuditLog)
    .where(whereClause)
    .orderBy(desc(roleAuditLog.createdAt), desc(roleAuditLog.id))
    .limit(params.pageSize)
    .offset(offset);

  return {
    items: rows.map((row) => ({
      id: row.id,
      targetUserId: row.targetUserId,
      targetName: row.targetName,
      targetEmail: row.targetEmail,
      action: row.action,
      role: row.role,
      actorLabel: row.actorLabel,
      reason: row.reason,
      piiScrubbed: row.piiScrubbed,
      createdAt: row.createdAt.getTime(),
    })),
    totalCount,
    matchingCount,
    page,
    pageSize: params.pageSize,
    totalPages,
  };
}
