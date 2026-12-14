import {
  canSelfAssignRole,
  isAdminOnlyRole,
  isAgeBand,
  isLearnLayout,
  resolvePostAuthRoute,
  type AdminOnlyRole,
  type AgeBand,
  type LearnLayout,
  type RoleMutationAction,
  type SelfAssignableRole,
} from '#lib/domain/auth/index.ts';

export const MAX_DISPLAY_NAME_LENGTH = 80;
export const MAX_EMAIL_LENGTH = 254;
export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 128;
export const MAX_AUDIT_REASON_LENGTH = 240;
export const MAX_USER_ID_LENGTH = 64;
export const MAX_TOKEN_LENGTH = 2048;

export const UNDER_13_SIGNUP_BLOCKED_MESSAGE =
  'Learners under 13 can practice all lessons free without an account. Parents and guardians can create an adult account instead.';
export const ADULT_ONLY_ROLES_MESSAGE =
  'Parent and instructor roles are available only for adult accounts (18 and older).';
export const TERMS_ACCEPTANCE_REQUIRED_MESSAGE =
  'Please agree to the Terms of Service and acknowledge the Privacy Policy to create an account.';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const FORBIDDEN_ROLE_FORM_KEYS = new Set([
  'admin',
  'reviewer',
  'moderator',
  'isadmin',
  'elevatedrole',
  'elevatedroles',
  'grantedrole',
  'grantedroles',
  'role',
]);

function hasControlChars(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) {
      return true;
    }
  }
  return false;
}

function readStringField(formData: FormData, key: string): string {
  const raw = formData.get(key);
  return typeof raw === 'string' ? raw : '';
}

function hasTruthyCheckbox(formData: FormData, key: string): boolean {
  const values = formData.getAll(key);
  return values.some((value) => {
    if (typeof value !== 'string') return false;
    const normalized = value.trim().toLowerCase();
    return (
      normalized === 'on' || normalized === 'true' || normalized === '1' || normalized === 'yes'
    );
  });
}

function detectForgedElevatedRoleFields(formData: FormData): boolean {
  for (const [rawKey, rawValue] of formData.entries()) {
    const key = rawKey.trim().toLowerCase();
    if (FORBIDDEN_ROLE_FORM_KEYS.has(key)) {
      return true;
    }
    if (key === 'roles' || key === 'roles[]' || key === 'optinroles') {
      if (typeof rawValue !== 'string') {
        return true;
      }
      const candidate = rawValue.trim().toLowerCase();
      if (candidate.length > 0 && !canSelfAssignRole(candidate as SelfAssignableRole)) {
        return true;
      }
    }
  }
  return false;
}

export interface ParsedSignupData {
  readonly displayName: string;
  readonly email: string;
  readonly password: string;
  readonly ageBand: Exclude<AgeBand, 'under_13'>;
  readonly guardianConfirmed: boolean;
  readonly termsAccepted: boolean;
  readonly optInRoles: readonly SelfAssignableRole[];
  readonly redirectTo: string;
}

export interface SignupFormValues {
  readonly displayName: string;
  readonly email: string;
  readonly ageBand: string;
  readonly guardianConfirmed: boolean;
  readonly termsAccepted: boolean;
  readonly parent: boolean;
  readonly instructor: boolean;
  readonly redirectTo: string;
}

export type ParseSignupResult =
  | { readonly ok: true; readonly data: ParsedSignupData }
  | {
      readonly ok: false;
      readonly status: number;
      readonly errors: Record<string, string>;
      readonly formError?: string;
      readonly values: SignupFormValues;
    };

export function parseSignupForm(formData: FormData): ParseSignupResult {
  const rawDisplayName = readStringField(formData, 'displayName');
  const rawEmail = readStringField(formData, 'email');
  const rawPassword = readStringField(formData, 'password');
  const rawAgeBand = readStringField(formData, 'ageBand').trim();
  const redirectTo = resolvePostAuthRoute(readStringField(formData, 'redirectTo'), '/learn');

  const roleEntries = formData
    .getAll('roles')
    .filter((entry): entry is string => typeof entry === 'string')
    .map((entry) => entry.trim().toLowerCase());

  const wantsParent = hasTruthyCheckbox(formData, 'parent') || roleEntries.includes('parent');
  const wantsInstructor =
    hasTruthyCheckbox(formData, 'instructor') || roleEntries.includes('instructor');
  const termsAccepted = formData.get('termsAccepted') === 'on';
  const isAdult = rawAgeBand === '18_plus';

  const values: SignupFormValues = {
    displayName: rawDisplayName.trim().slice(0, MAX_DISPLAY_NAME_LENGTH),
    email: rawEmail.trim().slice(0, MAX_EMAIL_LENGTH),
    ageBand: isAgeBand(rawAgeBand) ? rawAgeBand : '',
    guardianConfirmed: false,
    termsAccepted,
    parent: isAdult && wantsParent,
    instructor: isAdult && wantsInstructor,
    redirectTo,
  };

  if (detectForgedElevatedRoleFields(formData)) {
    return {
      ok: false,
      status: 400,
      errors: {},
      formError: 'You do not have permission to update roles.',
      values,
    };
  }

  const errors: Record<string, string> = {};

  if (
    hasControlChars(rawDisplayName) ||
    rawDisplayName.trim().length === 0 ||
    rawDisplayName.trim().length > MAX_DISPLAY_NAME_LENGTH
  ) {
    errors.displayName = 'Please enter a display name.';
  }

  const trimmedEmail = rawEmail.trim().toLowerCase();
  if (
    hasControlChars(rawEmail) ||
    trimmedEmail.length === 0 ||
    trimmedEmail.length > MAX_EMAIL_LENGTH ||
    !EMAIL_PATTERN.test(trimmedEmail)
  ) {
    errors.email = 'Please enter a valid email address.';
  }

  if (
    rawPassword.length < MIN_PASSWORD_LENGTH ||
    rawPassword.length > MAX_PASSWORD_LENGTH ||
    rawPassword.includes('\0')
  ) {
    errors.password = 'Password must be at least 8 characters.';
  }

  if (!isAgeBand(rawAgeBand)) {
    errors.ageBand = 'Please select an age group.';
  } else if (rawAgeBand === 'under_13') {
    errors.ageBand = UNDER_13_SIGNUP_BLOCKED_MESSAGE;
  }

  if ((wantsParent || wantsInstructor) && !isAdult) {
    errors.roles = ADULT_ONLY_ROLES_MESSAGE;
  }

  if (rawAgeBand !== 'under_13' && !termsAccepted) {
    errors.termsAccepted = TERMS_ACCEPTANCE_REQUIRED_MESSAGE;
  }

  if (Object.keys(errors).length > 0) {
    return {
      ok: false,
      status: 400,
      errors,
      values,
    };
  }

  const optInRoles: SelfAssignableRole[] = [];
  if (isAdult && wantsParent) optInRoles.push('parent');
  if (isAdult && wantsInstructor) optInRoles.push('instructor');

  return {
    ok: true,
    data: {
      displayName: rawDisplayName.trim(),
      email: trimmedEmail,
      password: rawPassword,
      ageBand: rawAgeBand as Exclude<AgeBand, 'under_13'>,
      guardianConfirmed: false,
      termsAccepted,
      optInRoles,
      redirectTo,
    },
  };
}

export interface ParsedLoginData {
  readonly email: string;
  readonly password: string;
  readonly redirectTo: string;
}

export type ParseLoginResult =
  | { readonly ok: true; readonly data: ParsedLoginData }
  | {
      readonly ok: false;
      readonly status: number;
      readonly formError: string;
      readonly values: { readonly email: string; readonly redirectTo: string };
    };

export function parseLoginForm(formData: FormData): ParseLoginResult {
  const rawEmail = readStringField(formData, 'email');
  const rawPassword = readStringField(formData, 'password');
  const redirectTo = resolvePostAuthRoute(readStringField(formData, 'redirectTo'), '/learn');
  const trimmedEmail = rawEmail.trim().toLowerCase();

  if (
    hasControlChars(rawEmail) ||
    trimmedEmail.length === 0 ||
    trimmedEmail.length > MAX_EMAIL_LENGTH ||
    !EMAIL_PATTERN.test(trimmedEmail) ||
    rawPassword.length === 0 ||
    rawPassword.length > MAX_PASSWORD_LENGTH ||
    rawPassword.includes('\0')
  ) {
    return {
      ok: false,
      status: 400,
      formError: 'Invalid email or password. Please try again.',
      values: {
        email: rawEmail.trim().slice(0, MAX_EMAIL_LENGTH),
        redirectTo,
      },
    };
  }

  return {
    ok: true,
    data: {
      email: trimmedEmail,
      password: rawPassword,
      redirectTo,
    },
  };
}

export type ParseAccountRolesResult =
  | {
      readonly ok: true;
      readonly data: { readonly parent: boolean; readonly instructor: boolean };
    }
  | {
      readonly ok: false;
      readonly status: number;
      readonly message: string;
    };

export function parseAccountRolesForm(formData: FormData): ParseAccountRolesResult {
  if (detectForgedElevatedRoleFields(formData)) {
    return {
      ok: false,
      status: 403,
      message: 'You do not have permission to update roles.',
    };
  }

  const roleEntries = formData
    .getAll('roles')
    .filter((entry): entry is string => typeof entry === 'string')
    .map((entry) => entry.trim().toLowerCase());

  return {
    ok: true,
    data: {
      parent: hasTruthyCheckbox(formData, 'parent') || roleEntries.includes('parent'),
      instructor: hasTruthyCheckbox(formData, 'instructor') || roleEntries.includes('instructor'),
    },
  };
}

export type ParseLearnLayoutResult =
  | { readonly ok: true; readonly layout: LearnLayout }
  | { readonly ok: false; readonly status: number; readonly message: string };

export function parseLearnLayoutForm(formData: FormData): ParseLearnLayoutResult {
  const rawLayout = readStringField(formData, 'learnLayout').trim();
  if (!isLearnLayout(rawLayout)) {
    return {
      ok: false,
      status: 400,
      message: 'Invalid learning layout preference.',
    };
  }
  return { ok: true, layout: rawLayout };
}

export interface ParsedAdminMutationData {
  readonly targetUserId: string;
  readonly role: AdminOnlyRole;
  readonly action: RoleMutationAction;
  readonly reason: string | null;
}

export type ParseAdminMutationResult =
  | { readonly ok: true; readonly data: ParsedAdminMutationData }
  | { readonly ok: false; readonly status: number; readonly message: string };

export function parseAdminMutationForm(formData: FormData): ParseAdminMutationResult {
  const rawTargetUserId = readStringField(formData, 'targetUserId');
  const rawRole = readStringField(formData, 'role').trim().toLowerCase();
  const rawAction = readStringField(formData, 'action').trim().toLowerCase();
  const rawReason = readStringField(formData, 'reason');

  if (
    hasControlChars(rawTargetUserId) ||
    rawTargetUserId.trim().length === 0 ||
    rawTargetUserId.trim().length > MAX_USER_ID_LENGTH
  ) {
    return { ok: false, status: 400, message: 'Invalid target account identifier.' };
  }

  if (!isAdminOnlyRole(rawRole as AdminOnlyRole)) {
    return { ok: false, status: 400, message: 'Only elevated roles can be modified here.' };
  }

  if (rawAction !== 'grant' && rawAction !== 'revoke') {
    return { ok: false, status: 400, message: 'Invalid role action.' };
  }

  if (hasControlChars(rawReason) || rawReason.trim().length > MAX_AUDIT_REASON_LENGTH) {
    return {
      ok: false,
      status: 400,
      message: `Audit note must be ${MAX_AUDIT_REASON_LENGTH} characters or fewer.`,
    };
  }

  const trimmedReason = rawReason.trim();
  return {
    ok: true,
    data: {
      targetUserId: rawTargetUserId.trim(),
      role: rawRole as AdminOnlyRole,
      action: rawAction,
      reason: trimmedReason.length > 0 ? trimmedReason : null,
    },
  };
}

export function parseAuthActionToken(rawToken: unknown): string | null {
  if (typeof rawToken !== 'string' || hasControlChars(rawToken)) {
    return null;
  }
  const trimmed = rawToken.trim();
  if (trimmed.length === 0 || trimmed.length > MAX_TOKEN_LENGTH) {
    return null;
  }
  return trimmed;
}

export interface ParsedForgotPasswordData {
  readonly email: string;
}

export type ParseForgotPasswordResult =
  | { readonly ok: true; readonly data: ParsedForgotPasswordData }
  | {
      readonly ok: false;
      readonly status: number;
      readonly emailError: string;
      readonly email: string;
    };

export function parseForgotPasswordForm(formData: FormData): ParseForgotPasswordResult {
  const rawEmail = readStringField(formData, 'email');
  const trimmedEmail = rawEmail.trim().toLowerCase();

  if (
    hasControlChars(rawEmail) ||
    trimmedEmail.length === 0 ||
    trimmedEmail.length > MAX_EMAIL_LENGTH ||
    !EMAIL_PATTERN.test(trimmedEmail)
  ) {
    return {
      ok: false,
      status: 400,
      emailError: 'Please enter a valid email address.',
      email: rawEmail.trim().slice(0, MAX_EMAIL_LENGTH),
    };
  }

  return {
    ok: true,
    data: { email: trimmedEmail },
  };
}

export interface ParsedResetPasswordData {
  readonly token: string;
  readonly password: string;
}

export type ParseResetPasswordResult =
  | { readonly ok: true; readonly data: ParsedResetPasswordData }
  | {
      readonly ok: false;
      readonly status: number;
      readonly errors: Record<string, string>;
      readonly formError?: string;
    };

export function parseResetPasswordForm(formData: FormData): ParseResetPasswordResult {
  const token = parseAuthActionToken(formData.get('token'));
  if (!token) {
    return {
      ok: false,
      status: 400,
      errors: {},
      formError: 'This password reset link is invalid or has expired. Request a new link below.',
    };
  }

  const rawPassword = readStringField(formData, 'password');
  const rawConfirmPassword = readStringField(formData, 'confirmPassword');
  const errors: Record<string, string> = {};

  if (rawPassword.includes('\0')) {
    errors.password = 'Password contains unsupported characters.';
  } else if (rawPassword.length < MIN_PASSWORD_LENGTH) {
    errors.password = 'Password must be at least 8 characters.';
  } else if (rawPassword.length > MAX_PASSWORD_LENGTH) {
    errors.password = 'Password must be 128 characters or fewer.';
  }

  if (rawConfirmPassword.includes('\0') || rawConfirmPassword !== rawPassword) {
    errors.confirmPassword = 'Passwords do not match.';
  }

  if (Object.keys(errors).length > 0) {
    return {
      ok: false,
      status: 400,
      errors,
    };
  }

  return {
    ok: true,
    data: {
      token,
      password: rawPassword,
    },
  };
}
