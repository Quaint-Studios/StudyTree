import { describe, expect, it, vi } from 'vitest';
import {
  CANONICAL_POSTAL_FOOTER,
  DEFAULT_EMAIL_FROM,
  DEFAULT_EMAIL_FROM_NAME,
  EmailDeliveryError,
  buildFeedbackConfirmationEmail,
  buildFeedbackReplyEmail,
  createMockEmailSender,
  createPlunkEmailSender,
  renderAccountDeletedTemplate,
  renderChildProfileAddedTemplate,
  renderParentalConsentFollowUpTemplate,
  renderParentalConsentRequestTemplate,
  renderPasswordResetTemplate,
  renderVerifyEmailTemplate,
  resolveEmailSender,
  validatePlunkBaseUrl,
} from './index.ts';

describe('validatePlunkBaseUrl SSRF and origin validation', () => {
  it('accepts valid public HTTPS origins and normalizes trailing slashes', () => {
    expect(validatePlunkBaseUrl('https://plunk.studytree.org')).toBe('https://plunk.studytree.org');
    expect(validatePlunkBaseUrl('https://plunk.studytree.org/')).toBe(
      'https://plunk.studytree.org',
    );
    expect(validatePlunkBaseUrl('  https://mail.example.org:8443/  ')).toBe(
      'https://mail.example.org:8443',
    );
  });

  it('rejects non-HTTPS schemes, credentials, paths, queries, fragments, and SSRF hosts', () => {
    const forbiddenUrls = [
      '',
      '   ',
      'http://plunk.example.com',
      'javascript:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      'ftp://plunk.example.com',
      'https://user:pass@plunk.example.com',
      'https://user@plunk.example.com',
      'https://:pass@plunk.example.com',
      'https://127.0.0.1',
      'https://127.0.0.2',
      'https://[::1]',
      'https://[::]',
      'https://[::ffff:127.0.0.1]',
      'https://[::ffff:169.254.169.254]',
      'https://[::ffff:0:127.0.0.1]',
      'https://[64:ff9b::127.0.0.1]',
      'https://[64:ff9b:1::127.0.0.1]',
      'https://[2002:7f00:0001::]',
      'https://[100::1]',
      'https://[2001::1]',
      'https://[fe80::1]',
      'https://[fc00::1]',
      'https://[fd00:ec2::254]',
      'https://[ff02::1]',
      'https://0.0.0.0',
      'https://169.254.169.254',
      'https://10.0.0.1',
      'https://172.16.0.1',
      'https://172.31.255.254',
      'https://192.168.1.1',
      'https://100.64.0.1',
      'https://198.18.0.1',
      'https://224.0.0.1',
      'https://2130706433',
      'https://0x7f000001',
      'https://0177.0.0.1',
      'https://127.1',
      'https://localhost',
      'https://localhost.',
      'https://foo.localhost',
      'https://metadata.google.internal',
      'https://metadata.goog',
      'https://printer.local',
      'https://service.internal',
      'https://router.home.arpa',
      'https://intranet',
      'https://plunk.example.com/extra/path',
      'https://plunk.example.com?x=1',
      'https://plunk.example.com#frag',
      'https://plunk.example.com\r\nX-Injected: 1',
      'https://plunk.example.com\0',
      `https://${'a'.repeat(2050)}.example.com`,
    ];

    for (const candidate of forbiddenUrls) {
      expect(() => validatePlunkBaseUrl(candidate), candidate).toThrowError(EmailDeliveryError);
      try {
        validatePlunkBaseUrl(candidate);
      } catch (err) {
        expect(err).toBeInstanceOf(EmailDeliveryError);
        expect((err as EmailDeliveryError).code).toBe('EMAIL_INVALID_CONFIG');
      }
    }
  });
});

describe('createPlunkEmailSender transport security and header validation', () => {
  it('posts expected Plunk v1 payload with subscribed false, redirect error, and AbortSignal timeout', async () => {
    const fetchSpy = vi.fn<typeof fetch>(async () => {
      return new Response(JSON.stringify({ success: true, data: { id: 'msg_01abc' } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    const sender = createPlunkEmailSender({
      baseUrl: 'https://mail.studytree.org/',
      apiKey: 'sk_live_test_key_123',
      fetchImpl: fetchSpy,
    });

    const result = await sender.send({
      to: 'Learner@Example.org',
      subject: 'Verify your StudyTree email address',
      html: '<p>Hello</p>',
      text: 'Hello',
    });

    expect(result).toEqual({
      delivered: true,
      driver: 'plunk',
      messageId: 'msg_01abc',
    });
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    const [url, init] = fetchSpy.mock.calls[0]!;
    expect(url).toBe('https://mail.studytree.org/v1/send');
    expect(init?.method).toBe('POST');
    expect(init?.redirect).toBe('manual');
    expect(init?.signal).toBeInstanceOf(AbortSignal);
    expect(init?.headers).toEqual({
      Authorization: 'Bearer sk_live_test_key_123',
      'Content-Type': 'application/json',
      Accept: 'application/json',
    });

    const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
    expect(body).toEqual({
      to: 'learner@example.org',
      subject: 'Verify your StudyTree email address',
      body: '<p>Hello</p>',
      from: DEFAULT_EMAIL_FROM,
      name: DEFAULT_EMAIL_FROM_NAME,
      subscribed: false,
    });
  });

  it('forwards validated RFC 8058 List-Unsubscribe headers and rejects CRLF header injection', async () => {
    const fetchSpy = vi.fn<typeof fetch>(async () => {
      return new Response(JSON.stringify({ success: true, data: { id: 'msg_02hdr' } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    const sender = createPlunkEmailSender({
      baseUrl: 'https://mail.studytree.org/',
      apiKey: 'sk_live_test_key_123',
      fetchImpl: fetchSpy,
    });

    await sender.send({
      to: 'adult@example.org',
      subject: 'Reply alert',
      html: '<p>Reply</p>',
      text: 'Reply',
      headers: {
        'List-Unsubscribe': '<https://studytree.org/feedback/unsubscribe?token=abc>',
        'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
      },
    });

    const [, init] = fetchSpy.mock.calls[0]!;
    const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
    expect(body.headers).toEqual({
      'List-Unsubscribe': '<https://studytree.org/feedback/unsubscribe?token=abc>',
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    });

    await expect(
      sender.send({
        to: 'adult@example.org',
        subject: 'Reply alert',
        html: '<p>Reply</p>',
        text: 'Reply',
        headers: {
          'List-Unsubscribe': '<https://studytree.org/unsub>\r\nBcc: evil@example.com',
        },
      }),
    ).rejects.toThrowError(EmailDeliveryError);
  });

  it('rejects 3xx redirect responses fail-closed without following redirects', async () => {
    const fetchSpy = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(null, {
        status: 302,
        headers: { location: 'http://127.0.0.1/internal' },
      }),
    );
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const sender = createPlunkEmailSender({
        baseUrl: 'https://mail.studytree.org',
        apiKey: 'sk_live_test_key_123',
        fetchImpl: fetchSpy,
      });

      await expect(
        sender.send({
          to: 'learner@example.org',
          subject: 'Verify your StudyTree email address',
          html: '<p>Hello</p>',
          text: 'Hello',
        }),
      ).rejects.toMatchObject({ code: 'EMAIL_HTTP_ERROR' });
      expect(fetchSpy).toHaveBeenCalledTimes(1);
    } finally {
      errorSpy.mockRestore();
    }
  });

  it('rejects CRLF, newline, null-byte, and address delimiter injections across all header fields', async () => {
    const fetchSpy = vi.fn<typeof fetch>();
    const sender = createPlunkEmailSender({
      baseUrl: 'https://mail.studytree.org',
      apiKey: 'sk_live_test_key',
      fetchImpl: fetchSpy,
    });

    const invalidMessages = [
      { to: 'user@example.com\r\nBcc: evil@attacker.com', subject: 'Ok' },
      { to: 'user@example.com\nBcc: evil@attacker.com', subject: 'Ok' },
      { to: 'user@example.com\0', subject: 'Ok' },
      { to: 'victim@example.com,localuser', subject: 'Ok' },
      { to: 'victim@example.com;bcc=evil', subject: 'Ok' },
      { to: '<victim@example.com>', subject: 'Ok' },
      {
        to: 'user@example.com',
        from: 'no-reply@studytree.org\r\nBcc: evil@attacker.com',
        subject: 'Ok',
      },
      { to: 'user@example.com', from: 'bad,sender@studytree.org', subject: 'Ok' },
      { to: 'user@example.com', subject: 'Verify\r\nBcc: evil@attacker.com' },
      { to: 'user@example.com', subject: 'Verify\nInjected' },
      { to: 'user@example.com', subject: 'Verify\0Null' },
      { to: 'user@example.com', fromName: 'StudyTree\r\nBcc: evil@attacker.com', subject: 'Ok' },
      { to: 'user@example.com', fromName: 'StudyTree\nEvil', subject: 'Ok' },
      { to: 'user@example.com', fromName: 'StudyTree\0', subject: 'Ok' },
      { to: 'user@example.com', subject: 'Ok', html: '<p>Hi\0</p>' },
      { to: 'user@example.com', subject: 'Ok', text: 'Hi\0' },
      { to: 'user@example.com', subject: 'Ok', html: '   ' },
      { to: 'user@example.com', subject: 'Ok', text: '   ' },
    ];

    for (const overrides of invalidMessages) {
      await expect(
        sender.send({
          to: overrides.to,
          from: overrides.from,
          fromName: overrides.fromName,
          subject: overrides.subject,
          html: overrides.html ?? '<p>Body</p>',
          text: overrides.text ?? 'Body',
        }),
      ).rejects.toMatchObject({
        name: 'EmailDeliveryError',
        code: 'EMAIL_INVALID_MESSAGE',
      });
    }

    expect(fetchSpy).not.toHaveBeenCalled();

    expect(() =>
      createPlunkEmailSender({
        baseUrl: 'https://mail.studytree.org',
        apiKey: 'sk_live\r\nX-Evil: 1',
      }),
    ).toThrowError(EmailDeliveryError);
    expect(() =>
      createPlunkEmailSender({
        baseUrl: 'https://mail.studytree.org',
        apiKey: '   ',
      }),
    ).toThrowError(EmailDeliveryError);
  });

  it('sanitizes HTTP 500 and network failure logs with zero leaked API keys, emails, or tokens', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const secretApiKey = 'sk_live_ultra_secret_987654';
    const recipientEmail = 'sensitive-learner@example.org';
    const secretToken = 'tok_secret_verify_xyz789';

    try {
      const httpFailSender = createPlunkEmailSender({
        baseUrl: 'https://mail.studytree.org',
        apiKey: secretApiKey,
        fetchImpl: async () =>
          new Response(
            JSON.stringify({
              error: `Failed sending to ${recipientEmail} with ${secretApiKey} and ${secretToken}`,
            }),
            { status: 500 },
          ),
      });

      await expect(
        httpFailSender.send({
          to: recipientEmail,
          subject: 'Verify',
          html: `<a href="https://studytree.org/verify-email?token=${secretToken}">Verify</a>`,
          text: `https://studytree.org/verify-email?token=${secretToken}`,
        }),
      ).rejects.toMatchObject({
        name: 'EmailDeliveryError',
        code: 'EMAIL_HTTP_ERROR',
      });

      const networkFailSender = createPlunkEmailSender({
        baseUrl: 'https://mail.studytree.org',
        apiKey: secretApiKey,
        timeoutMs: 25,
        fetchImpl: async () => {
          const err = new Error(
            `ECONNREFUSED for ${recipientEmail} Authorization: Bearer ${secretApiKey} token=${secretToken}`,
          ) as Error & { code?: string };
          err.code = 'ECONNREFUSED';
          throw err;
        },
      });

      await expect(
        networkFailSender.send({
          to: recipientEmail,
          subject: 'Verify',
          html: `<a href="https://studytree.org/verify-email?token=${secretToken}">Verify</a>`,
          text: `https://studytree.org/verify-email?token=${secretToken}`,
        }),
      ).rejects.toMatchObject({
        name: 'EmailDeliveryError',
        code: 'EMAIL_NETWORK_ERROR',
      });

      const serializedLogs = JSON.stringify(errorSpy.mock.calls);
      expect(serializedLogs).not.toContain(secretApiKey);
      expect(serializedLogs).not.toContain(recipientEmail);
      expect(serializedLogs).not.toContain(secretToken);
      expect(errorSpy).toHaveBeenCalledTimes(2);
    } finally {
      errorSpy.mockRestore();
    }
  });
});

describe('createMockEmailSender and resolveEmailSender', () => {
  it('captures bounded in-memory messages silently with zero console output', async () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    const infoSpy = vi.spyOn(console, 'info').mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      const mock = createMockEmailSender();
      const res = await mock.send({
        to: 'maya@example.org',
        subject: 'Verify your email',
        html: '<p>https://studytree.org/verify-email?token=secret_tok_123</p>',
        text: 'https://studytree.org/verify-email?token=secret_tok_123',
      });

      expect(res.delivered).toBe(true);
      expect(res.driver).toBe('mock');
      expect(mock.getMessages()).toHaveLength(1);
      expect(logSpy).not.toHaveBeenCalled();
      expect(infoSpy).not.toHaveBeenCalled();
      expect(warnSpy).not.toHaveBeenCalled();
      expect(errorSpy).not.toHaveBeenCalled();

      mock.clear();
      expect(mock.getMessages()).toHaveLength(0);
    } finally {
      logSpy.mockRestore();
      infoSpy.mockRestore();
      warnSpy.mockRestore();
      errorSpy.mockRestore();
    }
  });

  it('defaults to mock driver when unset and rejects unsupported drivers', () => {
    expect(resolveEmailSender({}).driver).toBe('mock');
    expect(resolveEmailSender({ driver: 'mock' }).driver).toBe('mock');
    expect(
      resolveEmailSender({
        driver: 'plunk',
        plunkBaseUrl: 'https://mail.studytree.org',
        plunkApiKey: 'sk_live_key',
      }).driver,
    ).toBe('plunk');
    expect(() => resolveEmailSender({ driver: 'smtp' })).toThrowError(EmailDeliveryError);
  });
});

describe('transactional email templates XSS defense and CAN-SPAM purity', () => {
  it('HTML-escapes malicious display names and rejects unsafe action URLs', () => {
    const xssNames = ['<script>alert(1)</script>', '"><img src=x onerror=alert(1)>', '&"\'<>'];

    for (const hostileName of xssNames) {
      const verify = renderVerifyEmailTemplate({
        displayName: hostileName,
        verifyUrl: 'https://studytree.org/verify-email?token=abc123&next=1',
      });
      const reset = renderPasswordResetTemplate({
        displayName: hostileName,
        resetUrl: 'https://studytree.org/reset-password?token=def456',
      });
      const deleted = renderAccountDeletedTemplate({
        displayName: hostileName,
      });

      for (const tpl of [verify, reset, deleted]) {
        expect(tpl.html).not.toContain('<script');
        expect(tpl.html).not.toMatch(/<img\b/i);
        expect(tpl.html).not.toMatch(/<[^>]*\bonerror=/i);
        expect(tpl.html).toContain(CANONICAL_POSTAL_FOOTER);
        expect(tpl.text).toContain(CANONICAL_POSTAL_FOOTER);
        expect(tpl.html).not.toMatch(/\b(donate|subscribe|newsletter|promo|discount|sale)\b/i);
        expect(tpl.text).not.toMatch(/\b(donate|subscribe|newsletter|promo|discount|sale)\b/i);
      }
    }

    const escapedImg = renderVerifyEmailTemplate({
      displayName: '"><img src=x onerror=alert(1)>',
      verifyUrl: 'https://studytree.org/verify-email?token=abc123',
    });
    expect(escapedImg.html).toContain('Hi &quot;&gt;&lt;img src=x onerror=alert(1)&gt;,');

    const encodedSpecials = renderVerifyEmailTemplate({
      displayName: '&"\'<>',
      verifyUrl: 'https://studytree.org/verify-email?token=a\'b"c',
    });
    expect(encodedSpecials.html).toContain('Hi &amp;&quot;&#39;&lt;&gt;,');
    expect(encodedSpecials.html).not.toContain('" onclick=');

    const hostileUrls = [
      'javascript:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      'http://evil.example/verify-email?token=abc',
      'http://localhost.evil.example/verify-email?token=abc',
      'https://user:pass@studytree.org/verify-email?token=abc',
      'https://studytree.org/verify-email?token=abc\r\nInjected: 1',
      '',
    ];

    for (const badUrl of hostileUrls) {
      expect(() => renderVerifyEmailTemplate({ displayName: 'Maya', verifyUrl: badUrl })).toThrow();
      expect(() =>
        renderPasswordResetTemplate({ displayName: 'Maya', resetUrl: badUrl }),
      ).toThrow();
      expect(() =>
        renderParentalConsentRequestTemplate({ displayName: 'Maya', confirmUrl: badUrl }),
      ).toThrow();
      expect(() =>
        renderParentalConsentFollowUpTemplate({ displayName: 'Maya', familyUrl: badUrl }),
      ).toThrow();
      expect(() =>
        renderChildProfileAddedTemplate({
          displayName: 'Maya',
          childNickname: 'Sam',
          familyUrl: badUrl,
        }),
      ).toThrow();
    }
  });

  it('renders all 3 parental consent and family receipt templates safely with phone, Tampa footer, zero pixels, and HTML escaping', () => {
    const hostileName = '"><script>alert(1)</script>&\'';
    const hostileChild = '<img src=x onerror=alert(1)>';

    const requestTpl = renderParentalConsentRequestTemplate({
      displayName: hostileName,
      confirmUrl: 'https://studytree.org/family/consent?token=abc123',
    });
    const followUpTpl = renderParentalConsentFollowUpTemplate({
      displayName: hostileName,
      familyUrl: 'https://studytree.org/family',
    });
    const addedTpl = renderChildProfileAddedTemplate({
      displayName: hostileName,
      childNickname: hostileChild,
      familyUrl: 'https://studytree.org/family',
    });

    expect(requestTpl.html).toContain('+1 (813) 773-3339');
    expect(requestTpl.text).toContain('+1 (813) 773-3339');
    expect(requestTpl.html).toContain('https://studytree.org/family/consent?token=abc123');
    expect(requestTpl.html).toContain('href="https://studytree.org/privacy"');
    expect(requestTpl.text).toContain('https://studytree.org/privacy');
    expect(requestTpl.html).toContain('verification link');
    expect(requestTpl.text).toContain('verification link');
    expect(requestTpl.html.toLowerCase()).not.toContain('one-click');
    expect(requestTpl.text.toLowerCase()).not.toContain('one-click');
    expect(requestTpl.html).toContain('valid for 72 hours');
    expect(requestTpl.text).toContain('valid for 72 hours');
    expect(requestTpl.html).toContain('within 96 hours');
    expect(requestTpl.text).toContain('within 96 hours');
    expect(requestTpl.html).toContain('12 to 36 hours');
    expect(requestTpl.text).toContain('12 to 36 hours');
    expect(addedTpl.html).toContain('&lt;img src=x onerror=alert(1)&gt;');

    const previewRequestTpl = renderParentalConsentRequestTemplate({
      displayName: 'Jordan',
      confirmUrl: 'https://preview.studytree.org/family/consent?token=xyz789',
    });
    expect(previewRequestTpl.html).toContain('href="https://preview.studytree.org/privacy"');
    expect(previewRequestTpl.text).toContain('https://preview.studytree.org/privacy');

    for (const tpl of [requestTpl, followUpTpl, addedTpl]) {
      expect(tpl.html).not.toContain('<script');
      expect(tpl.html).not.toMatch(/<img\b/i);
      expect(tpl.html).not.toMatch(/<[^>]*\bonerror=/i);
      expect(tpl.html).toContain(CANONICAL_POSTAL_FOOTER);
      expect(tpl.text).toContain(CANONICAL_POSTAL_FOOTER);
      expect(tpl.html).toContain('transactional account notice');
      expect(tpl.text).toContain('transactional account notice');
      expect(tpl.html).not.toMatch(/\b(donate|subscribe|newsletter|promo|discount|sale)\b/i);
      expect(tpl.text).not.toMatch(/\b(donate|subscribe|newsletter|promo|discount|sale)\b/i);
    }
  });

  it('renders zero-echo feedback confirmation and reply emails safely with Tampa footer, links, XSS escaping, and URL validation', () => {
    const hostileName = '"><script>alert(1)</script>&\'';
    const feedbackUrl = 'https://studytree.org/feedback';
    const unsubscribeUrl = 'https://studytree.org/feedback/unsubscribe?token=v1.payload.sig';

    const confirmTpl = buildFeedbackConfirmationEmail({
      displayName: hostileName,
      feedbackUrl,
      unsubscribeUrl,
    });
    const replyTpl = buildFeedbackReplyEmail({
      displayName: hostileName,
      feedbackUrl,
      unsubscribeUrl,
    });

    expect(confirmTpl.subject).toBe('We received your StudyTree note');
    expect(replyTpl.subject).toBe('New reply to your StudyTree note');

    for (const tpl of [confirmTpl, replyTpl]) {
      expect(tpl.html).not.toContain('<script');
      expect(tpl.html).not.toMatch(/<img\b/i);
      expect(tpl.html).not.toMatch(/<[^>]*\bonerror=/i);
      expect(tpl.html).toContain(CANONICAL_POSTAL_FOOTER);
      expect(tpl.text).toContain(CANONICAL_POSTAL_FOOTER);
      expect(tpl.html).toContain(feedbackUrl);
      expect(tpl.text).toContain(feedbackUrl);
      expect(tpl.html).toContain(unsubscribeUrl);
      expect(tpl.text).toContain(unsubscribeUrl);
      expect(tpl.html).toContain('never included in emails');
      expect(tpl.text).toContain('never included in emails');
      expect(tpl.html).not.toMatch(/\b(donate|subscribe|newsletter|promo|discount|sale)\b/i);
      expect(tpl.text).not.toMatch(/\b(donate|subscribe|newsletter|promo|discount|sale)\b/i);
    }

    for (const badUrl of ['javascript:alert(1)', 'http://evil.example/feedback', '']) {
      expect(() =>
        buildFeedbackConfirmationEmail({
          displayName: 'Maya',
          feedbackUrl: badUrl,
          unsubscribeUrl,
        }),
      ).toThrow();
      expect(() =>
        buildFeedbackConfirmationEmail({
          displayName: 'Maya',
          feedbackUrl,
          unsubscribeUrl: badUrl,
        }),
      ).toThrow();
      expect(() =>
        buildFeedbackReplyEmail({
          displayName: 'Maya',
          feedbackUrl: badUrl,
          unsubscribeUrl,
        }),
      ).toThrow();
      expect(() =>
        buildFeedbackReplyEmail({
          displayName: 'Maya',
          feedbackUrl,
          unsubscribeUrl: badUrl,
        }),
      ).toThrow();
    }
  });
});
