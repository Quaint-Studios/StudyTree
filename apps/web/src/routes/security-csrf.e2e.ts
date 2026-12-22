import { expect, test } from '@playwright/test';

const CSRF_PROTECTED_ENDPOINTS = [
  '/logout',
  '/login',
  '/account?/deleteAccount',
  '/family?/revokeConsent',
  '/admin?/mutateRole',
] as const;

const PUBLIC_AND_AUTH_ROUTES = ['/', '/learn', '/try', '/login', '/signup'] as const;

const TOKEN_SCRUB_ROUTES = [
  '/reset-password',
  '/verify-email',
  '/family/consent',
  '/feedback/unsubscribe',
] as const;

const TOKEN_SENTINEL = 'SENTINEL_SECRET';

test.describe('built-worker security, CSRF, and /try layout boundaries', () => {
  test('rejects cross-origin, null-origin, and origin-less form POSTs with HTTP 403', async ({
    page,
  }) => {
    const originCases: ReadonlyArray<{
      readonly label: string;
      readonly headers: Record<string, string>;
    }> = [
      {
        label: 'evil origin',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Origin: 'https://evil.example',
        },
      },
      {
        label: 'null origin',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Origin: 'null',
        },
      },
      {
        label: 'missing origin',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      },
    ];

    for (const endpoint of CSRF_PROTECTED_ENDPOINTS) {
      for (const originCase of originCases) {
        const response = await page.request.post(endpoint, {
          headers: originCase.headers,
          data: 'probe=1',
          failOnStatusCode: false,
        });
        expect(response.status(), `${endpoint} (${originCase.label}) should reject with 403`).toBe(
          403,
        );
      }
    }
  });

  test('allows origin-less RFC 8058 one-click unsubscribe POST past CSRF and validates token', async ({
    page,
  }) => {
    const response = await page.request.post('/feedback/unsubscribe/one-click?token=invalid', {
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      data: 'List-Unsubscribe=One-Click',
      failOnStatusCode: false,
    });

    expect(response.status()).not.toBe(403);
    expect(response.status()).toBe(400);
    expect(response.headers()['cache-control'] ?? '').toContain('no-store');
    expect(response.headers()['x-frame-options']).toBe('DENY');
  });

  test('enforces zero CSP violations, zero runtime errors, and zero /try mobile overflow', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const violations: string[] = [];
      (window as unknown as { __cspViolations: string[] }).__cspViolations = violations;
      window.addEventListener('securitypolicyviolation', (event) => {
        violations.push(`${event.violatedDirective}:${event.blockedURI}`);
      });
    });

    const pageErrors: string[] = [];
    page.on('pageerror', (error) => {
      pageErrors.push(error.message);
    });

    for (const route of PUBLIC_AND_AUTH_ROUTES) {
      await page.goto(route, { waitUntil: 'networkidle' });
      const violations = await page.evaluate(
        () => (window as unknown as { __cspViolations?: string[] }).__cspViolations ?? [],
      );
      expect(violations, `CSP violations on ${route}`).toEqual([]);
    }

    expect(pageErrors).toEqual([]);

    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto('/try', { waitUntil: 'networkidle' });

    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth);

    const visibleQrButton = page.getByRole('button', { name: 'Fullscreen QR' }).locator(':visible');
    await expect(visibleQrButton).toHaveCount(1);
    await visibleQrButton.click();
    const modal = page.getByRole('dialog', { name: 'Scan to open StudyTree' });
    await expect(modal).toBeVisible();

    await modal.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(modal).toBeHidden();

    await page.getByRole('button', { name: 'Send Notes to Kris' }).first().click();
    const notesModal = page.getByRole('dialog', { name: 'Send notes to Kris' });
    await expect(notesModal).toBeVisible();
    await notesModal.getByRole('button', { name: 'Close send notes dialog' }).click();
    await expect(notesModal).toBeHidden();

    const tryViolations = await page.evaluate(
      () => (window as unknown as { __cspViolations?: string[] }).__cspViolations ?? [],
    );
    expect(tryViolations).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('scrubs secret token query parameters immediately on sensitive token routes', async ({
    page,
  }) => {
    for (const route of TOKEN_SCRUB_ROUTES) {
      await page.goto(`${route}?token=${TOKEN_SENTINEL}`, { waitUntil: 'networkidle' });
      expect(page.url(), `${route} must scrub token from URL`).not.toContain(TOKEN_SENTINEL);
      expect(page.url(), `${route} must remove token query param`).not.toContain('token=');
    }
  });

  test('locks down /api/auth/* endpoints with 403 and strict baseline security headers', async ({
    page,
  }) => {
    const getSessionResponse = await page.request.get('/api/auth/get-session', {
      failOnStatusCode: false,
    });
    expect(getSessionResponse.status()).toBe(403);
    expect(getSessionResponse.headers()['cache-control'] ?? '').toContain('no-store');
    expect(getSessionResponse.headers()['x-content-type-options']).toBe('nosniff');
    expect(getSessionResponse.headers()['x-frame-options']).toBe('DENY');

    const signUpResponse = await page.request.post('/api/auth/sign-up/email', {
      headers: {
        'Content-Type': 'application/json',
      },
      data: {
        email: 'blocked@studytree.example',
        password: 'blocked-password-123',
        name: 'Blocked',
      },
      failOnStatusCode: false,
    });
    expect(signUpResponse.status()).toBe(403);
    expect(signUpResponse.headers()['cache-control'] ?? '').toContain('no-store');
    expect(signUpResponse.headers()['x-content-type-options']).toBe('nosniff');
    expect(signUpResponse.headers()['x-frame-options']).toBe('DENY');
  });
});
