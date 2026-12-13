import { describe, expect, it } from 'vitest';
import { sanitizeErrorForLog } from '#lib/server/logging/sanitize.ts';

describe('sanitizeErrorForLog adversarial log scrubbing', () => {
  it('strips raw Error messages, stack traces, causes, and extra properties containing PII', () => {
    const cause = new Error('DETAIL: email=kid@example.com ip=203.0.113.42');
    const err = new Error('SQLITE_CONSTRAINT: UNIQUE failed user.email=kid@example.com', {
      cause,
    }) as Error & {
      code?: string;
      email?: string;
      token?: string;
      sql?: string;
    };
    err.code = 'SQLITE_CONSTRAINT_UNIQUE';
    err.email = 'kid@example.com';
    err.token = 'secret-session-token';
    err.sql = "INSERT INTO user (email) VALUES ('kid@example.com')";

    const sanitized = sanitizeErrorForLog(err);

    expect(sanitized).toEqual({
      name: 'Error',
      code: 'SQLITE_CONSTRAINT_UNIQUE',
    });
    expect(Object.keys(sanitized).sort()).toEqual(['code', 'name']);
    expect(JSON.stringify(sanitized)).not.toContain('kid@example.com');
    expect(JSON.stringify(sanitized)).not.toContain('secret-session-token');
    expect(JSON.stringify(sanitized)).not.toContain('203.0.113.42');
  });

  it('drops tainted code or name values that contain emails, URLs, SQL, or spaces', () => {
    expect(
      sanitizeErrorForLog({
        name: 'SqliteError',
        code: 'email=kid@example.com',
      }),
    ).toEqual({ name: 'SqliteError' });

    expect(
      sanitizeErrorForLog({
        name: 'kid@example.com',
        code: 'SQLITE_BUSY',
      }),
    ).toEqual({ name: 'Error', code: 'SQLITE_BUSY' });

    expect(
      sanitizeErrorForLog({
        name: 'Error with spaces',
        code: '127.0.0.1',
      }),
    ).toEqual({ name: 'Error' });

    expect(
      sanitizeErrorForLog({
        name: 'A'.repeat(65),
        code: 'B'.repeat(65),
      }),
    ).toEqual({ name: 'Error' });
  });

  it('handles circular references, null-prototype objects, and hostile throwing getters safely', () => {
    const circular: Record<string, unknown> = {
      name: 'DatabaseError',
      code: 'ECONNREFUSED',
      email: 'kid@example.com',
    };
    circular.self = circular;

    expect(sanitizeErrorForLog(circular)).toEqual({
      name: 'DatabaseError',
      code: 'ECONNREFUSED',
    });

    const nullProto = Object.assign(Object.create(null) as Record<string, unknown>, {
      name: '  LibsqlError  ',
      code: '  SQLITE_LOCKED  ',
      secret: 'do-not-log',
    });
    expect(sanitizeErrorForLog(nullProto)).toEqual({
      name: 'LibsqlError',
      code: 'SQLITE_LOCKED',
    });

    const hostile = {
      get name() {
        throw new Error('getter explosion for kid@example.com');
      },
      get code() {
        throw new Error('code explosion');
      },
    };
    expect(sanitizeErrorForLog(hostile)).toEqual({ name: 'Error' });
  });

  it('returns fallback Error for primitives, null, undefined, arrays, and functions without leaking strings', () => {
    const inputs: unknown[] = [
      null,
      undefined,
      'SQLITE_CONSTRAINT user.email=kid@example.com',
      42,
      true,
      Symbol('kid@example.com'),
      ['kid@example.com'],
      () => 'kid@example.com',
    ];

    for (const input of inputs) {
      const sanitized = sanitizeErrorForLog(input);
      expect(sanitized).toEqual({ name: 'Error' });
      expect(JSON.stringify(sanitized)).not.toContain('kid@example.com');
    }
  });
});
