import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  assertSafeLocalDemoEnvironment,
  resolveLocalDemoEnvConfig,
} from '../../../../scripts/lib/press-demo-fixture.ts';

describe('assertSafeLocalDemoEnvironment', () => {
  it('accepts loopback origins paired with local SQLite file URLs', () => {
    expect(
      assertSafeLocalDemoEnvironment({
        origin: 'http://localhost:4173/',
        databaseUrl: 'file:.data/control.db',
      }),
    ).toEqual({
      origin: 'http://localhost:4173',
      databaseUrl: 'file:.data/control.db',
    });

    expect(
      assertSafeLocalDemoEnvironment({
        origin: 'http://127.0.0.1:4173',
        databaseUrl: 'file:local.db',
        tenantDbDriver: 'local',
        emailDriver: 'mock',
      }),
    ).toEqual({
      origin: 'http://127.0.0.1:4173',
      databaseUrl: 'file:local.db',
    });

    expect(
      assertSafeLocalDemoEnvironment({
        origin: 'http://[::1]:5173',
        databaseUrl: 'file:///tmp/studytree-control.db',
      }),
    ).toEqual({
      origin: 'http://[::1]:5173',
      databaseUrl: 'file:///tmp/studytree-control.db',
    });

    expect(
      assertSafeLocalDemoEnvironment({
        origin: 'https://localhost:4173',
        databaseUrl: 'file://localhost/tmp/studytree-control.db',
      }),
    ).toEqual({
      origin: 'https://localhost:4173',
      databaseUrl: 'file://localhost/tmp/studytree-control.db',
    });

    expect(
      assertSafeLocalDemoEnvironment({
        origin: 'http://localhost:4173',
        databaseUrl: 'file:///C:/tmp/studytree-control.db',
      }),
    ).toEqual({
      origin: 'http://localhost:4173',
      databaseUrl: 'file:///C:/tmp/studytree-control.db',
    });
  });

  it('refuses non-local and spoofed origins', () => {
    const disallowedOrigins = [
      'https://studytree.org',
      'https://staging.studytree.org',
      'http://localhost.evil.example',
      'http://127.0.0.2:4173',
      'http://0.0.0.0:4173',
      'ftp://localhost:4173',
      'javascript:alert(1)',
      '',
      '   ',
    ];

    for (const origin of disallowedOrigins) {
      expect(() =>
        assertSafeLocalDemoEnvironment({
          origin,
          databaseUrl: 'file:.data/control.db',
        }),
      ).toThrow();
    }
  });

  it('refuses remote database URLs, in-memory URLs, empty values, and path traversal', () => {
    const disallowedDatabaseUrls: ReadonlyArray<string | undefined> = [
      undefined,
      '',
      '   ',
      'libsql://studytree-prod.turso.io',
      'turso://studytree-prod.turso.io',
      'https://studytree-prod.turso.io',
      'http://127.0.0.1:8080',
      'wss://studytree-prod.turso.io',
      ':memory:',
      'file::memory:',
      'file:local.db?mode=memory',
      'file:',
      'file://',
      'file:///',
      'file://evil.example/share/control.db',
      'file:../outside.db',
      'file:.data/../../outside.db',
      'file:///tmp/%2e%2e/outside.db',
      'file:local.db#fragment',
      'local.db',
    ];

    for (const databaseUrl of disallowedDatabaseUrls) {
      expect(() =>
        assertSafeLocalDemoEnvironment({
          origin: 'http://localhost:4173',
          databaseUrl,
        }),
      ).toThrow();
    }
  });

  it('refuses control characters in origins, database URLs, and driver flags', () => {
    expect(() =>
      assertSafeLocalDemoEnvironment({
        origin: 'http://localhost:4173\n',
        databaseUrl: 'file:.data/control.db',
      }),
    ).toThrow();

    expect(() =>
      assertSafeLocalDemoEnvironment({
        origin: 'http://localhost:4173',
        databaseUrl: 'file:.data/control.db\u0000',
      }),
    ).toThrow();

    expect(() =>
      assertSafeLocalDemoEnvironment({
        origin: 'http://localhost:4173',
        databaseUrl: 'file:.data/control.db\r',
      }),
    ).toThrow();

    expect(() =>
      assertSafeLocalDemoEnvironment({
        origin: 'http://localhost:4173',
        databaseUrl: 'file:.data/control.db',
        tenantDbDriver: 'local\u007f',
      }),
    ).toThrow();
  });

  it('refuses remote tenant or transactional email drivers', () => {
    expect(() =>
      assertSafeLocalDemoEnvironment({
        origin: 'http://localhost:4173',
        databaseUrl: 'file:.data/control.db',
        tenantDbDriver: 'turso',
      }),
    ).toThrow();

    expect(() =>
      assertSafeLocalDemoEnvironment({
        origin: 'http://localhost:4173',
        databaseUrl: 'file:.data/control.db',
        emailDriver: 'plunk',
      }),
    ).toThrow();
  });
});

describe('resolveLocalDemoEnvConfig', () => {
  it('prefers explicit env over .dev.vars and .env while preserving remote URLs for fail-closed checks', async () => {
    const tempDir = await mkdtemp(join(tmpdir(), 'st-press-demo-env-'));
    try {
      await writeFile(
        join(tempDir, '.env'),
        'DATABASE_URL="libsql://remote.turso.io"\nTENANT_DB_DRIVER="turso"\nEMAIL_DRIVER="plunk"\n',
        'utf8',
      );

      const fromDotEnv = await resolveLocalDemoEnvConfig(tempDir, {});
      expect(fromDotEnv).toEqual({
        databaseUrl: 'libsql://remote.turso.io',
        tenantDbDriver: 'turso',
        emailDriver: 'plunk',
      });
      expect(() =>
        assertSafeLocalDemoEnvironment({
          origin: 'http://localhost:4173',
          ...fromDotEnv,
        }),
      ).toThrow();

      await writeFile(
        join(tempDir, '.dev.vars'),
        'DATABASE_URL="file:.data/control.db"\nTENANT_DB_DRIVER="local"\nEMAIL_DRIVER="mock"\n',
        'utf8',
      );

      const fromDevVars = await resolveLocalDemoEnvConfig(tempDir, {});
      expect(fromDevVars).toEqual({
        databaseUrl: 'file:.data/control.db',
        tenantDbDriver: 'local',
        emailDriver: 'mock',
      });

      const fromExplicitEnv = await resolveLocalDemoEnvConfig(tempDir, {
        DATABASE_URL: 'file:custom.db',
      });
      expect(fromExplicitEnv).toEqual({
        databaseUrl: 'file:custom.db',
        tenantDbDriver: 'local',
        emailDriver: 'mock',
      });

      await writeFile(
        join(tempDir, '.dev.vars'),
        'DATABASE_URL="file:local.db" # local sqlite\nTENANT_DB_DRIVER="local" # local folder\nEMAIL_DRIVER=\'mock\' # no outbound mail\n',
        'utf8',
      );

      const fromQuotedWithComments = await resolveLocalDemoEnvConfig(tempDir, {});
      expect(fromQuotedWithComments).toEqual({
        databaseUrl: 'file:local.db',
        tenantDbDriver: 'local',
        emailDriver: 'mock',
      });
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });
});
