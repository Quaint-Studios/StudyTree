import { sanitizeErrorForLog } from '#lib/server/logging/sanitize.ts';
import {
  DEFAULT_EMAIL_FROM,
  DEFAULT_EMAIL_FROM_NAME,
  type EmailSendResult,
  type EmailSender,
  type TransactionalEmailMessage,
} from './types.ts';

const MAX_BASE_URL_LENGTH = 2048;
const MAX_EMAIL_LENGTH = 254;
const MAX_SUBJECT_LENGTH = 200;
const MAX_FROM_NAME_LENGTH = 100;
const MAX_CUSTOM_HEADERS = 8;
const MAX_HEADER_NAME_LENGTH = 64;
const MAX_HEADER_VALUE_LENGTH = 998;
const DEFAULT_TIMEOUT_MS = 10_000;
const MAX_MOCK_HISTORY = 100;

const EMAIL_PATTERN = /^[^\s@,;<>()[\]\\":]+@[^\s@,;<>()[\]\\":]+\.[^\s@,;<>()[\]\\":]+$/;
const CUSTOM_HEADER_NAME_PATTERN = /^[A-Za-z0-9-]+$/;
const FORBIDDEN_HEADER_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const IPV4_PATTERN = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;
const HEX_GROUP_PATTERN = /^[0-9a-f]{1,4}$/;

const FORBIDDEN_HOSTNAMES = new Set(['localhost', 'metadata.goog', 'metadata.google.internal']);

const FORBIDDEN_HOSTNAME_SUFFIXES = ['.localhost', '.local', '.internal', '.home.arpa'] as const;

export type EmailErrorCode =
  'EMAIL_INVALID_CONFIG' | 'EMAIL_INVALID_MESSAGE' | 'EMAIL_HTTP_ERROR' | 'EMAIL_NETWORK_ERROR';

export class EmailDeliveryError extends Error {
  readonly code: EmailErrorCode;

  constructor(code: EmailErrorCode, message: string) {
    super(message);
    this.name = 'EmailDeliveryError';
    this.code = code;
  }
}

export interface PlunkEmailConfig {
  readonly baseUrl: string;
  readonly apiKey: string;
  readonly defaultFrom?: string;
  readonly defaultFromName?: string;
  readonly fetchImpl?: typeof fetch;
  readonly timeoutMs?: number;
}

export interface SentMockEmail {
  readonly to: string;
  readonly from: string;
  readonly fromName: string;
  readonly subject: string;
  readonly html: string;
  readonly text: string;
  readonly headers?: Readonly<Record<string, string>>;
  readonly sentAt: string;
}

export interface MockEmailSender extends EmailSender {
  readonly driver: 'mock';
  getMessages(): readonly SentMockEmail[];
  clear(): void;
}

function hasControlOrLineBreak(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) {
      return true;
    }
  }
  return false;
}

function parseIpv4Octets(hostname: string): readonly [number, number, number, number] | null {
  const match = IPV4_PATTERN.exec(hostname);
  if (!match) {
    return null;
  }
  const a = Number(match[1]);
  const b = Number(match[2]);
  const c = Number(match[3]);
  const d = Number(match[4]);
  if (a > 255 || b > 255 || c > 255 || d > 255) {
    return null;
  }
  return [a, b, c, d];
}

function isForbiddenIpv4(octets: readonly [number, number, number, number]): boolean {
  const [a, b, c] = octets;
  if (a === 0) return true;
  if (a === 10) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 0 && c === 0) return true;
  if (a === 192 && b === 168) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a >= 224) return true;
  return false;
}

function parseIpv6Hextets(rawAddress: string): readonly number[] | null {
  let address = rawAddress.toLowerCase();
  const zoneIndex = address.indexOf('%');
  if (zoneIndex !== -1) {
    address = address.slice(0, zoneIndex);
  }

  let tailGroups: number[] = [];
  if (address.includes('.')) {
    const lastColon = address.lastIndexOf(':');
    if (lastColon === -1) {
      return null;
    }
    const ipv4Part = address.slice(lastColon + 1);
    const octets = parseIpv4Octets(ipv4Part);
    if (!octets) {
      return null;
    }
    tailGroups = [(octets[0] << 8) | octets[1], (octets[2] << 8) | octets[3]];
    address = address.slice(0, lastColon);
  }

  const doubleColonParts = address.split('::');
  if (doubleColonParts.length > 2) {
    return null;
  }

  const parseSide = (side: string): number[] | null => {
    if (side === '') {
      return [];
    }
    const tokens = side.split(':');
    const result: number[] = [];
    for (const token of tokens) {
      if (!HEX_GROUP_PATTERN.test(token)) {
        return null;
      }
      result.push(Number.parseInt(token, 16));
    }
    return result;
  };

  const left = parseSide(doubleColonParts[0] ?? '');
  if (!left) {
    return null;
  }

  if (doubleColonParts.length === 1) {
    const full = [...left, ...tailGroups];
    return full.length === 8 ? full : null;
  }

  const right = parseSide(doubleColonParts[1] ?? '');
  if (!right) {
    return null;
  }

  const missing = 8 - (left.length + right.length + tailGroups.length);
  if (missing < 1) {
    return null;
  }

  return [...left, ...Array<number>(missing).fill(0), ...right, ...tailGroups];
}

function isForbiddenIpv6(rawAddress: string): boolean {
  const groups = parseIpv6Hextets(rawAddress);
  if (!groups) {
    return true;
  }

  const isAllZeroPrefix =
    groups[0] === 0 && groups[1] === 0 && groups[2] === 0 && groups[3] === 0 && groups[4] === 0;

  if (
    isAllZeroPrefix &&
    groups[5] === 0 &&
    groups[6] === 0 &&
    (groups[7] === 0 || groups[7] === 1)
  ) {
    return true;
  }

  if (isAllZeroPrefix && (groups[5] === 0xffff || groups[5] === 0)) {
    const hi = groups[6] ?? 0;
    const lo = groups[7] ?? 0;
    const mapped: readonly [number, number, number, number] = [
      (hi >> 8) & 0xff,
      hi & 0xff,
      (lo >> 8) & 0xff,
      lo & 0xff,
    ];
    if (isForbiddenIpv4(mapped)) {
      return true;
    }
  }

  if (
    groups[0] === 0 &&
    groups[1] === 0 &&
    groups[2] === 0 &&
    groups[3] === 0 &&
    groups[4] === 0xffff &&
    groups[5] === 0
  ) {
    return true;
  }

  const first = groups[0] ?? 0;
  if ((first & 0xfe00) === 0xfc00) return true;
  if ((first & 0xffc0) === 0xfe80) return true;
  if ((first & 0xffc0) === 0xfec0) return true;
  if ((first & 0xff00) === 0xff00) return true;
  if (first === 0x2002) return true;
  if (first === 0x2001 && groups[1] === 0) return true;
  if (first === 0x0100 && groups[1] === 0 && groups[2] === 0 && groups[3] === 0) return true;

  if (groups[0] === 0x0064 && groups[1] === 0xff9b && groups[2] === 1) {
    return true;
  }

  if (
    groups[0] === 0x0064 &&
    groups[1] === 0xff9b &&
    groups[2] === 0 &&
    groups[3] === 0 &&
    groups[4] === 0 &&
    groups[5] === 0
  ) {
    const hi = groups[6] ?? 0;
    const lo = groups[7] ?? 0;
    const mapped: readonly [number, number, number, number] = [
      (hi >> 8) & 0xff,
      hi & 0xff,
      (lo >> 8) & 0xff,
      lo & 0xff,
    ];
    if (isForbiddenIpv4(mapped)) {
      return true;
    }
  }

  return false;
}

function isForbiddenPlunkHostname(rawHostname: string): boolean {
  const normalized = rawHostname.toLowerCase().replace(/\.+$/, '');
  if (normalized.length === 0) {
    return true;
  }

  if (normalized.startsWith('[') && normalized.endsWith(']')) {
    return isForbiddenIpv6(normalized.slice(1, -1));
  }

  if (normalized.includes(':')) {
    return isForbiddenIpv6(normalized);
  }

  if (FORBIDDEN_HOSTNAMES.has(normalized)) {
    return true;
  }

  for (const suffix of FORBIDDEN_HOSTNAME_SUFFIXES) {
    if (normalized.endsWith(suffix)) {
      return true;
    }
  }

  const ipv4 = parseIpv4Octets(normalized);
  if (ipv4) {
    return isForbiddenIpv4(ipv4);
  }

  if (!normalized.includes('.')) {
    return true;
  }

  return false;
}

/**
 * Validates and normalizes the self-hosted Plunk HTTPS origin, rejecting
 * non-HTTPS schemes, embedded credentials, query/path components, and
 * loopback, RFC 1918, link-local, or internal SSRF destinations.
 */
export function validatePlunkBaseUrl(rawUrl: string): string {
  if (typeof rawUrl !== 'string' || hasControlOrLineBreak(rawUrl)) {
    throw new EmailDeliveryError('EMAIL_INVALID_CONFIG', 'Invalid Plunk base URL.');
  }

  const trimmed = rawUrl.trim();
  if (trimmed.length === 0 || trimmed.length > MAX_BASE_URL_LENGTH) {
    throw new EmailDeliveryError('EMAIL_INVALID_CONFIG', 'Invalid Plunk base URL.');
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new EmailDeliveryError('EMAIL_INVALID_CONFIG', 'Invalid Plunk base URL.');
  }

  if (parsed.protocol !== 'https:') {
    throw new EmailDeliveryError('EMAIL_INVALID_CONFIG', 'Plunk base URL must use HTTPS.');
  }

  if (parsed.username !== '' || parsed.password !== '') {
    throw new EmailDeliveryError(
      'EMAIL_INVALID_CONFIG',
      'Plunk base URL must not contain credentials.',
    );
  }

  if (
    parsed.search !== '' ||
    parsed.hash !== '' ||
    (parsed.pathname !== '/' && parsed.pathname !== '')
  ) {
    throw new EmailDeliveryError('EMAIL_INVALID_CONFIG', 'Plunk base URL must be an origin only.');
  }

  if (isForbiddenPlunkHostname(parsed.hostname)) {
    throw new EmailDeliveryError('EMAIL_INVALID_CONFIG', 'Plunk base URL host is not permitted.');
  }

  return parsed.origin;
}

function validateHeaderAddress(value: string, fieldName: string): string {
  if (typeof value !== 'string' || hasControlOrLineBreak(value)) {
    throw new EmailDeliveryError('EMAIL_INVALID_MESSAGE', `Invalid email ${fieldName} address.`);
  }
  const trimmed = value.trim().toLowerCase();
  if (trimmed.length === 0 || trimmed.length > MAX_EMAIL_LENGTH || !EMAIL_PATTERN.test(trimmed)) {
    throw new EmailDeliveryError('EMAIL_INVALID_MESSAGE', `Invalid email ${fieldName} address.`);
  }
  return trimmed;
}

function validateHeaderText(value: string, fieldName: string, maxLength: number): string {
  if (typeof value !== 'string' || hasControlOrLineBreak(value)) {
    throw new EmailDeliveryError('EMAIL_INVALID_MESSAGE', `Invalid email ${fieldName}.`);
  }
  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed.length > maxLength) {
    throw new EmailDeliveryError('EMAIL_INVALID_MESSAGE', `Invalid email ${fieldName}.`);
  }
  return trimmed;
}

interface ValidatedTransactionalMessage {
  readonly to: string;
  readonly from: string;
  readonly fromName: string;
  readonly subject: string;
  readonly html: string;
  readonly text: string;
  readonly headers?: Readonly<Record<string, string>>;
}

function validateCustomHeaders(
  rawHeaders: Readonly<Record<string, string>> | undefined,
): Readonly<Record<string, string>> | undefined {
  if (rawHeaders === undefined) {
    return undefined;
  }
  if (typeof rawHeaders !== 'object' || rawHeaders === null || Array.isArray(rawHeaders)) {
    throw new EmailDeliveryError('EMAIL_INVALID_MESSAGE', 'Invalid email headers.');
  }

  const keys = Object.keys(rawHeaders);
  if (keys.length === 0) {
    return undefined;
  }
  if (keys.length > MAX_CUSTOM_HEADERS) {
    throw new EmailDeliveryError('EMAIL_INVALID_MESSAGE', 'Too many custom email headers.');
  }

  const validated: Record<string, string> = {};
  for (const key of keys) {
    if (
      FORBIDDEN_HEADER_KEYS.has(key) ||
      key.length === 0 ||
      key.length > MAX_HEADER_NAME_LENGTH ||
      hasControlOrLineBreak(key) ||
      !CUSTOM_HEADER_NAME_PATTERN.test(key)
    ) {
      throw new EmailDeliveryError('EMAIL_INVALID_MESSAGE', 'Invalid custom email header name.');
    }
    const rawValue = rawHeaders[key];
    if (typeof rawValue !== 'string' || hasControlOrLineBreak(rawValue)) {
      throw new EmailDeliveryError('EMAIL_INVALID_MESSAGE', 'Invalid custom email header value.');
    }
    const trimmed = rawValue.trim();
    if (trimmed.length === 0 || trimmed.length > MAX_HEADER_VALUE_LENGTH) {
      throw new EmailDeliveryError('EMAIL_INVALID_MESSAGE', 'Invalid custom email header value.');
    }
    validated[key] = trimmed;
  }

  return validated;
}

function validateTransactionalMessage(
  message: TransactionalEmailMessage,
  defaultFrom: string,
  defaultFromName: string,
): ValidatedTransactionalMessage {
  const to = validateHeaderAddress(message.to, 'recipient');
  const from = validateHeaderAddress(message.from ?? defaultFrom, 'sender');
  const fromName = validateHeaderText(
    message.fromName ?? defaultFromName,
    'sender name',
    MAX_FROM_NAME_LENGTH,
  );
  const subject = validateHeaderText(message.subject, 'subject', MAX_SUBJECT_LENGTH);
  const headers = validateCustomHeaders(message.headers);

  if (
    typeof message.html !== 'string' ||
    message.html.trim().length === 0 ||
    message.html.includes('\0')
  ) {
    throw new EmailDeliveryError('EMAIL_INVALID_MESSAGE', 'Invalid email HTML body.');
  }
  if (
    typeof message.text !== 'string' ||
    message.text.trim().length === 0 ||
    message.text.includes('\0')
  ) {
    throw new EmailDeliveryError('EMAIL_INVALID_MESSAGE', 'Invalid email text body.');
  }

  return {
    to,
    from,
    fromName,
    subject,
    html: message.html,
    text: message.text,
    ...(headers ? { headers } : {}),
  };
}

function extractSafeMessageId(payload: unknown): string | undefined {
  if (typeof payload !== 'object' || payload === null) {
    return undefined;
  }
  const record = payload as Record<string, unknown>;
  const candidate =
    typeof record.id === 'string'
      ? record.id
      : typeof record.data === 'object' &&
          record.data !== null &&
          typeof (record.data as Record<string, unknown>).id === 'string'
        ? ((record.data as Record<string, unknown>).id as string)
        : undefined;
  if (!candidate) {
    return undefined;
  }
  const trimmed = candidate.trim();
  if (trimmed.length === 0 || trimmed.length > 128 || hasControlOrLineBreak(trimmed)) {
    return undefined;
  }
  return trimmed;
}

type NetworkFailureReason =
  'timeout' | 'aborted' | 'illegal_invocation' | 'redirect_error' | 'tls_or_dns' | 'network_error';

function classifyNetworkFailureReason(err: unknown): NetworkFailureReason {
  if (!(err instanceof Error)) {
    return 'network_error';
  }
  const name = err.name.toLowerCase();
  const message = err.message.toLowerCase();
  if (name === 'timeouterror' || message.includes('timed out') || message.includes('timeout')) {
    return 'timeout';
  }
  if (name === 'aborterror' || message.includes('abort')) {
    return 'aborted';
  }
  if (message.includes('illegal invocation')) {
    return 'illegal_invocation';
  }
  if (message.includes('redirect')) {
    return 'redirect_error';
  }
  if (
    message.includes('tls') ||
    message.includes('ssl') ||
    message.includes('cert') ||
    message.includes('dns') ||
    message.includes('enotfound') ||
    message.includes('connection')
  ) {
    return 'tls_or_dns';
  }
  return 'network_error';
}

/**
 * Creates a transactional email sender targeting Self-Hosted Plunk's /v1/send endpoint.
 * Never logs recipient addresses, verification tokens, or API keys.
 */
export function createPlunkEmailSender(config: PlunkEmailConfig): EmailSender {
  const origin = validatePlunkBaseUrl(config.baseUrl);
  if (typeof config.apiKey !== 'string' || hasControlOrLineBreak(config.apiKey)) {
    throw new EmailDeliveryError('EMAIL_INVALID_CONFIG', 'Invalid Plunk API key.');
  }
  const apiKey = config.apiKey.trim();
  if (apiKey.length === 0) {
    throw new EmailDeliveryError('EMAIL_INVALID_CONFIG', 'Missing Plunk API key.');
  }

  const defaultFrom = validateHeaderAddress(config.defaultFrom ?? DEFAULT_EMAIL_FROM, 'sender');
  const defaultFromName = validateHeaderText(
    config.defaultFromName ?? DEFAULT_EMAIL_FROM_NAME,
    'sender name',
    MAX_FROM_NAME_LENGTH,
  );
  const fetchImpl: typeof fetch =
    config.fetchImpl ?? ((input, init) => globalThis.fetch(input, init));
  const timeoutMs =
    typeof config.timeoutMs === 'number' &&
    Number.isFinite(config.timeoutMs) &&
    config.timeoutMs > 0
      ? config.timeoutMs
      : DEFAULT_TIMEOUT_MS;
  const endpoint = `${origin}/v1/send`;

  return {
    driver: 'plunk',
    async send(message: TransactionalEmailMessage): Promise<EmailSendResult> {
      const validated = validateTransactionalMessage(message, defaultFrom, defaultFromName);

      let response: Response;
      try {
        response = await fetchImpl(endpoint, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify({
            to: validated.to,
            subject: validated.subject,
            body: validated.html,
            from: validated.from,
            name: validated.fromName,
            subscribed: false,
            ...(validated.headers ? { headers: validated.headers } : {}),
          }),
          redirect: 'manual',
          signal: AbortSignal.timeout(timeoutMs),
        });
      } catch (err) {
        const deliveryError = new EmailDeliveryError(
          'EMAIL_NETWORK_ERROR',
          'Transactional email request failed.',
        );
        console.error('[Email] Transactional email network failure.', {
          ...sanitizeErrorForLog(err),
          deliveryCode: deliveryError.code,
          reason: classifyNetworkFailureReason(err),
        });
        throw deliveryError;
      }

      if (
        response.type === 'opaqueredirect' ||
        (response.status >= 300 && response.status < 400) ||
        !response.ok
      ) {
        const deliveryError = new EmailDeliveryError(
          'EMAIL_HTTP_ERROR',
          'Transactional email provider rejected the request.',
        );
        console.error('[Email] Transactional email HTTP failure.', {
          ...sanitizeErrorForLog(deliveryError),
          status: response.status,
        });
        throw deliveryError;
      }

      let messageId: string | undefined;
      try {
        const json: unknown = await response.json();
        messageId = extractSafeMessageId(json);
      } catch {
        // Ignore empty or non-JSON success payloads from the mail relay.
      }

      return {
        delivered: true,
        driver: 'plunk',
        messageId,
      };
    },
  };
}

/**
 * Creates a bounded in-memory mock email sender for automated tests and local development.
 * Validates all message headers strictly without printing recipient PII or tokens.
 */
export function createMockEmailSender(
  options: { readonly defaultFrom?: string; readonly defaultFromName?: string } = {},
): MockEmailSender {
  const defaultFrom = validateHeaderAddress(options.defaultFrom ?? DEFAULT_EMAIL_FROM, 'sender');
  const defaultFromName = validateHeaderText(
    options.defaultFromName ?? DEFAULT_EMAIL_FROM_NAME,
    'sender name',
    MAX_FROM_NAME_LENGTH,
  );
  const messages: SentMockEmail[] = [];
  let sequence = 0;

  return {
    driver: 'mock',
    async send(message: TransactionalEmailMessage): Promise<EmailSendResult> {
      const validated = validateTransactionalMessage(message, defaultFrom, defaultFromName);
      sequence += 1;
      if (messages.length >= MAX_MOCK_HISTORY) {
        messages.shift();
      }
      messages.push({
        ...validated,
        sentAt: new Date().toISOString(),
      });
      return {
        delivered: true,
        driver: 'mock',
        messageId: `mock-${sequence}`,
      };
    },
    getMessages(): readonly SentMockEmail[] {
      return [...messages];
    },
    clear(): void {
      messages.length = 0;
    },
  };
}
