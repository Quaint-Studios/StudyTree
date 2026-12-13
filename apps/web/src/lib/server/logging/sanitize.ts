const SAFE_IDENTIFIER_PATTERN = /^[A-Za-z][A-Za-z0-9_-]{0,63}$/;

export interface SanitizedLogError {
  readonly name: string;
  readonly code?: string;
}

function extractSafeToken(value: unknown): string | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }
  const trimmed = value.trim();
  if (!SAFE_IDENTIFIER_PATTERN.test(trimmed)) {
    return undefined;
  }
  return trimmed;
}

/**
 * Extracts only a bounded non-PII error name and optional error code for operational logs.
 * Drops message text, stack traces, nested causes, and arbitrary properties.
 */
export function sanitizeErrorForLog(err: unknown): SanitizedLogError {
  let rawName: unknown;
  let rawCode: unknown;

  if (typeof err === 'object' && err !== null) {
    const record = err as Record<string, unknown>;
    try {
      rawName = record.name;
    } catch {
      rawName = undefined;
    }
    try {
      rawCode = record.code;
    } catch {
      rawCode = undefined;
    }
  }

  const name = extractSafeToken(rawName) ?? 'Error';
  const code = extractSafeToken(rawCode);

  if (code !== undefined) {
    return { name, code };
  }
  return { name };
}
