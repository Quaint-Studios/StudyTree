import type { RenderedEmailTemplate } from './types.ts';

export const CANONICAL_POSTAL_FOOTER =
  'Quaint Studios LLC, 5004 E Fowler Ave, Ste C #349, Tampa, FL 33617, United States';

const MAX_DISPLAY_NAME_LENGTH = 80;
const MAX_ACTION_URL_LENGTH = 2048;

function hasControlChars(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) {
      return true;
    }
  }
  return false;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeDisplayName(rawName: string): string {
  if (typeof rawName !== 'string') {
    return 'there';
  }
  let cleaned = '';
  for (let i = 0; i < rawName.length; i += 1) {
    const code = rawName.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) {
      cleaned += ' ';
    } else {
      cleaned += rawName[i];
    }
  }
  const collapsed = cleaned.replace(/\s+/g, ' ').trim().slice(0, MAX_DISPLAY_NAME_LENGTH);
  return collapsed.length > 0 ? collapsed : 'there';
}

function validateTemplateActionUrl(rawUrl: string): string {
  if (typeof rawUrl !== 'string' || hasControlChars(rawUrl)) {
    throw new Error('Invalid email action URL.');
  }
  const trimmed = rawUrl.trim();
  if (trimmed.length === 0 || trimmed.length > MAX_ACTION_URL_LENGTH) {
    throw new Error('Invalid email action URL.');
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('Invalid email action URL.');
  }
  if (parsed.username !== '' || parsed.password !== '') {
    throw new Error('Email action URL must not contain credentials.');
  }
  const isLocalHttp =
    parsed.protocol === 'http:' &&
    (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1');
  if (parsed.protocol !== 'https:' && !isLocalHttp) {
    throw new Error('Email action URL must use HTTPS.');
  }
  return parsed.toString();
}

function wrapTransactionalHtml(title: string, bodyHtml: string): string {
  const escapedTitle = escapeHtml(title);
  const escapedFooter = escapeHtml(CANONICAL_POSTAL_FOOTER);
  return [
    '<!doctype html>',
    '<html lang="en">',
    '<head>',
    '<meta charset="utf-8" />',
    '<meta name="viewport" content="width=device-width, initial-scale=1.0" />',
    `<title>${escapedTitle}</title>`,
    '</head>',
    '<body style="margin:0;padding:24px 16px;background-color:#F7F8F7;color:#111915;font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,Helvetica,Arial,sans-serif;line-height:1.55;">',
    '<div style="max-width:560px;margin:0 auto;background-color:#FFFFFF;border:1px solid #E2E6E3;border-radius:12px;padding:28px 24px;">',
    '<p style="margin:0 0 18px 0;font-size:15px;font-weight:700;letter-spacing:-0.01em;color:#1A5C38;">StudyTree</p>',
    bodyHtml,
    '<hr style="border:none;border-top:1px solid #E2E6E3;margin:24px 0 16px 0;" />',
    '<p style="margin:0 0 6px 0;font-size:12px;color:#55635B;">This is a transactional account notice from StudyTree.</p>',
    `<p style="margin:0;font-size:12px;color:#55635B;">${escapedFooter}</p>`,
    '</div>',
    '</body>',
    '</html>',
  ].join('\n');
}

export interface VerifyEmailTemplateInput {
  readonly displayName: string;
  readonly verifyUrl: string;
}

export function renderVerifyEmailTemplate(input: VerifyEmailTemplateInput): RenderedEmailTemplate {
  const safeName = sanitizeDisplayName(input.displayName);
  const safeUrl = validateTemplateActionUrl(input.verifyUrl);
  const escapedName = escapeHtml(safeName);
  const escapedUrl = escapeHtml(safeUrl);
  const subject = 'Verify your StudyTree email address';

  const bodyHtml = [
    `<h1 style="margin:0 0 12px 0;font-size:21px;line-height:1.25;color:#111915;">Verify your email address</h1>`,
    `<p style="margin:0 0 14px 0;font-size:15px;color:#2C3831;">Hi ${escapedName},</p>`,
    '<p style="margin:0 0 18px 0;font-size:15px;color:#2C3831;">Confirm this email address for your StudyTree account by opening the link below.</p>',
    `<p style="margin:0 0 20px 0;"><a href="${escapedUrl}" style="display:inline-block;padding:11px 18px;background-color:#1F6E43;color:#FFFFFF;text-decoration:none;border-radius:8px;font-size:14px;font-weight:600;">Verify Email Address</a></p>`,
    '<p style="margin:0 0 10px 0;font-size:13px;color:#55635B;">Or copy and paste this link into your browser:</p>',
    `<p style="margin:0 0 16px 0;font-size:13px;word-break:break-all;color:#1F6E43;"><a href="${escapedUrl}" style="color:#1F6E43;">${escapedUrl}</a></p>`,
    '<p style="margin:0 0 10px 0;font-size:13px;color:#55635B;">This verification link expires in 1 hour.</p>',
    '<p style="margin:0;font-size:13px;color:#55635B;">If you did not create a StudyTree account or request this verification email, you can safely ignore it.</p>',
  ].join('\n');

  const text = [
    `Hi ${safeName},`,
    '',
    'Confirm this email address for your StudyTree account by opening the link below:',
    safeUrl,
    '',
    'This verification link expires in 1 hour.',
    'If you did not create a StudyTree account or request this verification email, you can safely ignore it.',
    '',
    'This is a transactional account notice from StudyTree.',
    CANONICAL_POSTAL_FOOTER,
  ].join('\n');

  return {
    subject,
    html: wrapTransactionalHtml(subject, bodyHtml),
    text,
  };
}

export interface PasswordResetTemplateInput {
  readonly displayName: string;
  readonly resetUrl: string;
}

export function renderPasswordResetTemplate(
  input: PasswordResetTemplateInput,
): RenderedEmailTemplate {
  const safeName = sanitizeDisplayName(input.displayName);
  const safeUrl = validateTemplateActionUrl(input.resetUrl);
  const escapedName = escapeHtml(safeName);
  const escapedUrl = escapeHtml(safeUrl);
  const subject = 'Reset your StudyTree password';

  const bodyHtml = [
    '<h1 style="margin:0 0 12px 0;font-size:21px;line-height:1.25;color:#111915;">Reset your password</h1>',
    `<p style="margin:0 0 14px 0;font-size:15px;color:#2C3831;">Hi ${escapedName},</p>`,
    '<p style="margin:0 0 18px 0;font-size:15px;color:#2C3831;">We received a request to reset the password for your StudyTree account. Use the link below to choose a new password.</p>',
    `<p style="margin:0 0 20px 0;"><a href="${escapedUrl}" style="display:inline-block;padding:11px 18px;background-color:#1F6E43;color:#FFFFFF;text-decoration:none;border-radius:8px;font-size:14px;font-weight:600;">Reset Password</a></p>`,
    '<p style="margin:0 0 10px 0;font-size:13px;color:#55635B;">Or copy and paste this link into your browser:</p>',
    `<p style="margin:0 0 16px 0;font-size:13px;word-break:break-all;color:#1F6E43;"><a href="${escapedUrl}" style="color:#1F6E43;">${escapedUrl}</a></p>`,
    '<p style="margin:0 0 10px 0;font-size:13px;color:#55635B;">This link expires in 1 hour and can only be used once. Resetting your password signs out all active sessions.</p>',
    '<p style="margin:0;font-size:13px;color:#55635B;">If you did not request a password reset, you can safely ignore this email. If you have security concerns about your account, contact <a href="mailto:privacy@studytree.org" style="color:#1F6E43;">privacy@studytree.org</a>.</p>',
  ].join('\n');

  const text = [
    `Hi ${safeName},`,
    '',
    'We received a request to reset the password for your StudyTree account. Open the link below to choose a new password:',
    safeUrl,
    '',
    'This link expires in 1 hour and can only be used once. Resetting your password signs out all active sessions.',
    'If you did not request a password reset, you can safely ignore this email. If you have security concerns about your account, contact privacy@studytree.org.',
    '',
    'This is a transactional account notice from StudyTree.',
    CANONICAL_POSTAL_FOOTER,
  ].join('\n');

  return {
    subject,
    html: wrapTransactionalHtml(subject, bodyHtml),
    text,
  };
}

export interface AccountDeletedTemplateInput {
  readonly displayName: string;
}

export function renderAccountDeletedTemplate(
  input: AccountDeletedTemplateInput,
): RenderedEmailTemplate {
  const safeName = sanitizeDisplayName(input.displayName);
  const escapedName = escapeHtml(safeName);
  const subject = 'Your StudyTree account has been deleted';

  const bodyHtml = [
    '<h1 style="margin:0 0 12px 0;font-size:21px;line-height:1.25;color:#111915;">Account deletion confirmed</h1>',
    `<p style="margin:0 0 14px 0;font-size:15px;color:#2C3831;">Hi ${escapedName},</p>`,
    '<p style="margin:0 0 14px 0;font-size:15px;color:#2C3831;">This email confirms that your StudyTree account, active sessions, and isolated account database have been permanently deleted.</p>',
    '<p style="margin:0;font-size:13px;color:#55635B;">If you did not initiate this deletion or have questions about your privacy rights, contact <a href="mailto:privacy@studytree.org" style="color:#1F6E43;">privacy@studytree.org</a>.</p>',
  ].join('\n');

  const text = [
    `Hi ${safeName},`,
    '',
    'This email confirms that your StudyTree account, active sessions, and isolated account database have been permanently deleted.',
    'If you did not initiate this deletion or have questions about your privacy rights, contact privacy@studytree.org.',
    '',
    'This is a transactional account notice from StudyTree.',
    CANONICAL_POSTAL_FOOTER,
  ].join('\n');

  return {
    subject,
    html: wrapTransactionalHtml(subject, bodyHtml),
    text,
  };
}
