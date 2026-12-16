import { EMAIL_DRIVER, EMAIL_FROM, PLUNK_API_KEY, PLUNK_BASE_URL } from '$app/env/private';
import {
  EmailDeliveryError,
  createMockEmailSender,
  createPlunkEmailSender,
  type MockEmailSender,
} from './plunk.ts';
import {
  DEFAULT_EMAIL_FROM,
  type EmailSendResult,
  type EmailSender,
  type TransactionalEmailMessage,
} from './types.ts';

export {
  EmailDeliveryError,
  createMockEmailSender,
  createPlunkEmailSender,
  validatePlunkBaseUrl,
  type EmailErrorCode,
  type MockEmailSender,
  type PlunkEmailConfig,
  type SentMockEmail,
} from './plunk.ts';
export {
  CANONICAL_POSTAL_FOOTER,
  buildFeedbackConfirmationEmail,
  buildFeedbackReplyEmail,
  renderAccountDeletedTemplate,
  renderChildProfileAddedTemplate,
  renderParentalConsentFollowUpTemplate,
  renderParentalConsentRequestTemplate,
  renderPasswordResetTemplate,
  renderVerifyEmailTemplate,
  type AccountDeletedTemplateInput,
  type ChildProfileAddedTemplateInput,
  type FeedbackEmailTemplateInput,
  type ParentalConsentFollowUpTemplateInput,
  type ParentalConsentRequestTemplateInput,
  type PasswordResetTemplateInput,
  type VerifyEmailTemplateInput,
} from './templates.ts';
export {
  DEFAULT_EMAIL_FROM,
  DEFAULT_EMAIL_FROM_NAME,
  type EmailDriverName,
  type EmailSendResult,
  type EmailSender,
  type RenderedEmailTemplate,
  type TransactionalEmailMessage,
} from './types.ts';

export interface EmailEnvConfig {
  readonly driver?: string;
  readonly plunkBaseUrl?: string;
  readonly plunkApiKey?: string;
  readonly emailFrom?: string;
  readonly fetchImpl?: typeof fetch;
}

/**
 * Instantiates the configured transactional email driver from environment settings.
 * Defaults to the in-memory mock driver when EMAIL_DRIVER is unset or "mock".
 */
export function resolveEmailSender(config: EmailEnvConfig): EmailSender {
  const defaultFrom = config.emailFrom?.trim() || DEFAULT_EMAIL_FROM;
  const driver = config.driver?.trim().toLowerCase() ?? '';

  if (driver === 'plunk') {
    return createPlunkEmailSender({
      baseUrl: config.plunkBaseUrl ?? '',
      apiKey: config.plunkApiKey ?? '',
      defaultFrom,
      fetchImpl: config.fetchImpl,
    });
  }

  if (driver === '' || driver === 'mock') {
    return createMockEmailSender({ defaultFrom });
  }

  throw new EmailDeliveryError('EMAIL_INVALID_CONFIG', 'Unsupported email driver.');
}

let cachedSender: EmailSender | null = null;
let overrideSender: EmailSender | null = null;

function getActiveEmailSender(): EmailSender {
  if (overrideSender) {
    return overrideSender;
  }
  if (!cachedSender) {
    cachedSender = resolveEmailSender({
      driver: EMAIL_DRIVER,
      plunkBaseUrl: PLUNK_BASE_URL,
      plunkApiKey: PLUNK_API_KEY,
      emailFrom: EMAIL_FROM,
    });
  }
  return cachedSender;
}

/**
 * Overrides or clears the active email sender for automated tests.
 */
export function _setEmailSenderForTests(sender: EmailSender | null): void {
  overrideSender = sender;
  if (sender === null) {
    cachedSender = null;
  }
}

/**
 * Returns the active mock sender when running in mock mode, or null in Plunk mode.
 */
export function _getActiveMockEmailSender(): MockEmailSender | null {
  const active = getActiveEmailSender();
  return active.driver === 'mock' ? (active as MockEmailSender) : null;
}

export const emailSender: EmailSender = {
  get driver() {
    return getActiveEmailSender().driver;
  },
  send(message: TransactionalEmailMessage): Promise<EmailSendResult> {
    return getActiveEmailSender().send(message);
  },
};
