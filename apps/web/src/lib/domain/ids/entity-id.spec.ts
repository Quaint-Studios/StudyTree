import { describe, expect, it } from 'vitest';
import {
  ID_PREFIXES,
  createEntityId,
  createEntityIdGenerator,
  extractTimestampMs,
  isEntityId,
  isSafeTenantDbName,
  toTenantDbName,
  type EntityKind,
  type TenantId,
} from '#lib/domain/ids/index.ts';

const CROCKFORD_LOWER_PATTERN = /^[0-7][0-9a-hjkmnp-tv-z]{25}$/;

describe('entity-id domain module', () => {
  it('generates 30-char prefixed Crockford Base32 UUIDv7 IDs for all kinds', () => {
    const kinds = Object.keys(ID_PREFIXES) as EntityKind[];

    for (const kind of kinds) {
      const id = createEntityId(kind);
      const prefix = ID_PREFIXES[kind];

      expect(id).toHaveLength(30);
      expect(id.startsWith(`${prefix}_`)).toBe(true);
      expect(CROCKFORD_LOWER_PATTERN.test(id.slice(4))).toBe(true);
      expect(isEntityId(kind, id)).toBe(true);
    }
  });

  it('round-trips timestamps for epoch 0, current time, and year 2100', () => {
    const timestamps = [0, Date.now(), Date.UTC(2100, 0, 1)];

    for (const timestamp of timestamps) {
      const generate = createEntityIdGenerator();
      const id = generate('user', timestamp);
      expect(extractTimestampMs(id)).toBe(timestamp);
    }
  });

  it('generates 1,000 unique ascending IDs within the same millisecond', () => {
    const fixedMs = Date.now() + 1000;
    const ids: string[] = [];

    for (let i = 0; i < 1000; i += 1) {
      ids.push(createEntityId('roleAudit', fixedMs));
    }

    expect(new Set(ids).size).toBe(1000);
    for (let i = 1; i < ids.length; i += 1) {
      expect(ids[i] > ids[i - 1]).toBe(true);
      expect(extractTimestampMs(ids[i])).toBe(fixedMs);
    }
  });

  it('remains strictly monotonic across backward clock rollbacks without collisions', () => {
    const generate = createEntityIdGenerator();
    const first = generate('session', 1_750_000_000_500);
    const rolledBack = generate('session', 1_750_000_000_200);
    const rolledBackFurther = generate('session', 1_700_000_000_000);

    expect(rolledBack > first).toBe(true);
    expect(rolledBackFurther > rolledBack).toBe(true);
    expect(extractTimestampMs(rolledBack)).toBe(1_750_000_000_500);
    expect(extractTimestampMs(rolledBackFurther)).toBe(1_750_000_000_500);
  });

  it('rejects cross-entity prefix confusion', () => {
    const tenantId = createEntityId('tenant');
    const userId = createEntityId('user');
    const feedbackThreadId = createEntityId('feedbackThread');
    const feedbackMessageId = createEntityId('feedbackMessage');

    expect(isEntityId('tenant', tenantId)).toBe(true);
    expect(isEntityId('user', tenantId)).toBe(false);
    expect(isEntityId('tenant', userId)).toBe(false);
    expect(isEntityId('roleAudit', userId)).toBe(false);
    expect(isEntityId('feedbackThread', feedbackThreadId)).toBe(true);
    expect(isEntityId('feedbackMessage', feedbackMessageId)).toBe(true);
    expect(isEntityId('feedbackThread', feedbackMessageId)).toBe(false);
    expect(isEntityId('feedbackMessage', feedbackThreadId)).toBe(false);
    expect(isEntityId('feedbackThread', userId)).toBe(false);
  });

  it('rejects malformed IDs, invalid Crockford characters, and invalid timestamps', () => {
    const badIds = [
      '',
      'usr_',
      'usr_0123456789abcdefghjkmnpqr',
      'usr_0123456789abcdefghjkmnpqrst',
      'USR_0123456789abcdefghjkmnpqrs',
      'usr_0123456789ABCDEFGHIJKMNPQR',
      'usr_0123456789abcdefghijkmnopq',
      'usr_0123456789abcdefghjklmnpqr',
      'usr_0123456789abcdefghjkmnupqr',
      'usr_8123456789abcdefghjkmnpqrs',
      '../etc/passwd',
      "usr_0123456789' OR 1=1--",
    ];

    for (const badId of badIds) {
      expect(isEntityId('user', badId)).toBe(false);
      expect(extractTimestampMs(badId)).toBeNull();
    }

    expect(isEntityId('user', null)).toBe(false);
    expect(isEntityId('user', 12345)).toBe(false);

    const generate = createEntityIdGenerator();
    expect(() => generate('user', -1)).toThrow(RangeError);
    expect(() => generate('user', Number.NaN)).toThrow(RangeError);
    expect(() => generate('user', Number.POSITIVE_INFINITY)).toThrow(RangeError);
    expect(() => generate('user', Number.NEGATIVE_INFINITY)).toThrow(RangeError);
  });

  it('derives and validates Turso-safe tenant database names', () => {
    const tenantId = createEntityId('tenant');
    const dbName = toTenantDbName(tenantId);

    expect(dbName).toBe(`st-ten-${tenantId.slice(4)}`);
    expect(dbName.length).toBe(33);
    expect(isSafeTenantDbName(dbName)).toBe(true);

    const unsafeNames = [
      '../escape',
      'st-ten-../escape',
      'st-ten-0123456789ABCDEFGHJKMNPQRS',
      'st-ten-0123456789abcdefghjkmnpqr ',
      'st-ten-0123456789abcdefghijkmnopq',
      'st-usr-0123456789abcdefghjkmnpqrs',
      'st-ten-short',
      '',
    ];

    for (const unsafeName of unsafeNames) {
      expect(isSafeTenantDbName(unsafeName)).toBe(false);
    }

    const wrongPrefixTenant = 'usr_0123456789abcdefghjkmnpqrs' as TenantId;
    expect(() => toTenantDbName(wrongPrefixTenant)).toThrow(RangeError);
    expect(() => toTenantDbName('../escape' as TenantId)).toThrow(RangeError);
  });
});
