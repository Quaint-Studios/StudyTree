export const DEFAULT_EMAIL_FROM = 'no-reply@notify.studytree.org';
export const DEFAULT_EMAIL_FROM_NAME = 'StudyTree';

export type EmailDriverName = 'mock' | 'plunk';

export interface TransactionalEmailMessage {
  readonly to: string;
  readonly subject: string;
  readonly html: string;
  readonly text: string;
  readonly from?: string;
  readonly fromName?: string;
  readonly headers?: Readonly<Record<string, string>>;
}

export interface EmailSendResult {
  readonly delivered: boolean;
  readonly driver: EmailDriverName;
  readonly messageId?: string;
}

export interface EmailSender {
  readonly driver: EmailDriverName;
  send(message: TransactionalEmailMessage): Promise<EmailSendResult>;
}

export interface RenderedEmailTemplate {
  readonly subject: string;
  readonly html: string;
  readonly text: string;
}
