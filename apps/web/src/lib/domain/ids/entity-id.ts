const CROCKFORD_ALPHABET = '0123456789abcdefghjkmnpqrstvwxyz';
const CROCKFORD_DECODE_MAP: ReadonlyMap<string, bigint> = new Map(
  Array.from(CROCKFORD_ALPHABET, (char, index) => [char, BigInt(index)]),
);

const CROCKFORD_BODY_PATTERN = /^[0-7][0-9a-hjkmnp-tv-z]{25}$/;
const TENANT_DB_NAME_PATTERN = /^st-ten-[0-9a-hjkmnp-tv-z]{26}$/;

const MAX_TIMESTAMP_MS = 0xffff_ffff_ffff;
const MAX_SEQUENCE = 0xfff;
const UUID_VERSION_7 = 0x7n;
const UUID_VARIANT_RFC9562 = 0x2n;

export const ID_PREFIXES = {
  user: 'usr',
  session: 'ses',
  account: 'acc',
  verification: 'ver',
  tenant: 'ten',
  roleAudit: 'aud',
  feedbackThread: 'fbt',
  feedbackMessage: 'fbm',
} as const;

export type EntityKind = keyof typeof ID_PREFIXES;
export type IdPrefix<K extends EntityKind> = (typeof ID_PREFIXES)[K];
export type EntityId<K extends EntityKind> = `${IdPrefix<K>}_${string}` & {
  readonly __entityKind: K;
};

export type UserId = EntityId<'user'>;
export type SessionId = EntityId<'session'>;
export type AccountId = EntityId<'account'>;
export type VerificationId = EntityId<'verification'>;
export type TenantId = EntityId<'tenant'>;
export type RoleAuditId = EntityId<'roleAudit'>;
export type FeedbackThreadId = EntityId<'feedbackThread'>;
export type FeedbackMessageId = EntityId<'feedbackMessage'>;

const KNOWN_PREFIXES: ReadonlySet<string> = new Set(Object.values(ID_PREFIXES));

function encodeCrockfordBase32(value: bigint): string {
  let remaining = value;
  const chars = new Array<string>(26);
  for (let i = 25; i >= 0; i -= 1) {
    chars[i] = CROCKFORD_ALPHABET[Number(remaining & 31n)];
    remaining >>= 5n;
  }
  return chars.join('');
}

function decodeCrockfordBase32(body: string): bigint {
  let value = 0n;
  for (let i = 0; i < body.length; i += 1) {
    const digit = CROCKFORD_DECODE_MAP.get(body[i]);
    if (digit === undefined) {
      throw new RangeError(`Invalid Crockford Base32 character: ${body[i]}`);
    }
    value = (value << 5n) | digit;
  }
  return value;
}

export type EntityIdGenerator = <K extends EntityKind>(kind: K, nowMs?: number) => EntityId<K>;

/**
 * Creates an isolated monotonic prefixed UUIDv7 generator.
 * Guarantees strictly ascending IDs within the same millisecond and across backward clock jumps.
 */
export function createEntityIdGenerator(): EntityIdGenerator {
  let lastTimestampMs = -1;
  let lastSequence = 0;

  return function generateEntityId<K extends EntityKind>(kind: K, nowMs?: number): EntityId<K> {
    if (typeof kind !== 'string' || !Object.hasOwn(ID_PREFIXES, kind)) {
      throw new RangeError(`Unknown entity kind: ${String(kind)}`);
    }

    const rawMs = nowMs === undefined ? Date.now() : nowMs;
    if (
      typeof rawMs !== 'number' ||
      !Number.isFinite(rawMs) ||
      rawMs < 0 ||
      rawMs > MAX_TIMESTAMP_MS
    ) {
      throw new RangeError(`Invalid timestamp milliseconds: ${String(rawMs)}`);
    }

    const inputMs = Math.floor(rawMs);

    let timestampMs: number;
    let sequence: number;

    if (inputMs > lastTimestampMs) {
      timestampMs = inputMs;
      sequence = 0;
    } else {
      timestampMs = lastTimestampMs;
      sequence = lastSequence + 1;
      if (sequence > MAX_SEQUENCE) {
        if (timestampMs >= MAX_TIMESTAMP_MS) {
          throw new RangeError('Entity ID timestamp space exhausted');
        }
        timestampMs += 1;
        sequence = 0;
      }
    }

    lastTimestampMs = timestampMs;
    lastSequence = sequence;

    const randomBytes = new Uint8Array(8);
    crypto.getRandomValues(randomBytes);

    let randB = BigInt(randomBytes[0] & 0x3f);
    for (let i = 1; i < 8; i += 1) {
      randB = (randB << 8n) | BigInt(randomBytes[i]);
    }

    const uuidInt =
      (BigInt(timestampMs) << 80n) |
      (UUID_VERSION_7 << 76n) |
      (BigInt(sequence) << 64n) |
      (UUID_VARIANT_RFC9562 << 62n) |
      randB;

    return `${ID_PREFIXES[kind]}_${encodeCrockfordBase32(uuidInt)}` as EntityId<K>;
  };
}

const defaultGenerator = createEntityIdGenerator();

/**
 * Generates a prefixed lowercase Crockford-Base32 RFC 9562 UUIDv7 identifier.
 */
export function createEntityId<K extends EntityKind>(kind: K, nowMs?: number): EntityId<K> {
  return defaultGenerator(kind, nowMs);
}

/**
 * Runtime type guard verifying exact entity prefix and 26-character Crockford Base32 body.
 */
export function isEntityId<K extends EntityKind>(kind: K, value: unknown): value is EntityId<K> {
  if (typeof kind !== 'string' || !Object.hasOwn(ID_PREFIXES, kind)) {
    return false;
  }
  if (typeof value !== 'string') {
    return false;
  }
  const prefix = `${ID_PREFIXES[kind]}_`;
  if (!value.startsWith(prefix)) {
    return false;
  }
  const body = value.slice(prefix.length);
  return CROCKFORD_BODY_PATTERN.test(body);
}

/**
 * Decodes the 48-bit Unix millisecond timestamp from a valid prefixed entity ID.
 */
export function extractTimestampMs(id: string): number | null {
  if (typeof id !== 'string') {
    return null;
  }
  const separatorIndex = id.indexOf('_');
  if (separatorIndex <= 0) {
    return null;
  }
  const prefix = id.slice(0, separatorIndex);
  if (!KNOWN_PREFIXES.has(prefix)) {
    return null;
  }
  const body = id.slice(separatorIndex + 1);
  if (!CROCKFORD_BODY_PATTERN.test(body)) {
    return null;
  }
  const uuidInt = decodeCrockfordBase32(body);
  return Number(uuidInt >> 80n);
}

/**
 * Validates that a tenant database name matches the strict Turso-safe lowercase identifier pattern.
 */
export function isSafeTenantDbName(value: unknown): value is string {
  return typeof value === 'string' && TENANT_DB_NAME_PATTERN.test(value);
}

/**
 * Derives the deterministic Turso-safe database name for a tenant ID (`st-ten-<26-char>`).
 */
export function toTenantDbName(tenantId: TenantId): string {
  if (!isEntityId('tenant', tenantId)) {
    throw new RangeError('Invalid tenant ID');
  }
  const dbName = `st-ten-${tenantId.slice(ID_PREFIXES.tenant.length + 1)}`;
  if (!isSafeTenantDbName(dbName)) {
    throw new RangeError('Derived tenant database name failed safety check');
  }
  return dbName;
}
