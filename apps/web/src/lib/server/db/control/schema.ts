import { relations, sql } from 'drizzle-orm';
import { index, integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import {
  AGE_BANDS,
  LEARN_LAYOUTS,
  ROLES,
  type AgeBand,
  type LearnLayout,
  type Role,
} from '#lib/domain/auth/index.ts';
import { PARENTAL_CONSENT_STATUSES, type ParentalConsentStatus } from '#lib/domain/family/index.ts';
import {
  FEEDBACK_SENDER_ROLES,
  FEEDBACK_THREAD_STATUSES,
  FEEDBACK_TOPICS,
  type FeedbackSenderRole,
  type FeedbackThreadStatus,
  type FeedbackTopic,
} from '#lib/domain/feedback/index.ts';
import { createEntityId } from '#lib/domain/ids/index.ts';
import { user } from './auth.schema.ts';

export * from './auth.schema.ts';

export const ROLE_AUDIT_ACTIONS = ['granted', 'revoked'] as const;
export type RoleAuditAction = (typeof ROLE_AUDIT_ACTIONS)[number];

export const TENANT_STATUSES = ['active', 'deleting', 'deleted'] as const;
export type TenantStatus = (typeof TENANT_STATUSES)[number];

export const userRole = sqliteTable(
  'user_role',
  {
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    role: text('role', { enum: ROLES }).$type<Role>().notNull(),
    grantedAt: integer('granted_at', { mode: 'timestamp_ms' })
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
      .notNull(),
    grantedBy: text('granted_by').references(() => user.id, { onDelete: 'set null' }),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.role] }),
    index('user_role_role_idx').on(table.role),
    index('user_role_user_id_idx').on(table.userId),
  ],
);

export const roleAuditLog = sqliteTable(
  'role_audit_log',
  {
    id: text('id')
      .primaryKey()
      .$defaultFn(() => createEntityId('roleAudit')),
    targetUserId: text('target_user_id').references(() => user.id, { onDelete: 'set null' }),
    targetEmail: text('target_email').notNull(),
    targetName: text('target_name').notNull(),
    action: text('action', { enum: ROLE_AUDIT_ACTIONS }).$type<RoleAuditAction>().notNull(),
    role: text('role', { enum: ROLES }).$type<Role>().notNull(),
    actorUserId: text('actor_user_id').references(() => user.id, { onDelete: 'set null' }),
    actorLabel: text('actor_label').notNull(),
    reason: text('reason'),
    piiScrubbed: integer('pii_scrubbed', { mode: 'boolean' }).default(false).notNull(),
    actorPiiScrubbed: integer('actor_pii_scrubbed', { mode: 'boolean' }).default(false).notNull(),
    createdAt: integer('created_at', { mode: 'timestamp_ms' })
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
      .notNull(),
  },
  (table) => [
    index('role_audit_log_created_at_idx').on(table.createdAt),
    index('role_audit_log_action_idx').on(table.action),
    index('role_audit_log_role_idx').on(table.role),
    index('role_audit_log_target_user_id_idx').on(table.targetUserId),
    index('role_audit_log_target_email_idx').on(table.targetEmail),
    index('role_audit_log_actor_user_id_idx').on(table.actorUserId),
    index('role_audit_log_actor_label_idx').on(table.actorLabel),
  ],
);

export const userTenant = sqliteTable(
  'user_tenant',
  {
    userId: text('user_id')
      .primaryKey()
      .references(() => user.id, { onDelete: 'cascade' }),
    tenantId: text('tenant_id')
      .notNull()
      .unique()
      .$defaultFn(() => createEntityId('tenant')),
    dbName: text('db_name').notNull().unique(),
    dbUrl: text('db_url'),
    region: text('region'),
    status: text('status', { enum: TENANT_STATUSES })
      .$type<TenantStatus>()
      .default('active')
      .notNull(),
    createdAt: integer('created_at', { mode: 'timestamp_ms' })
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
      .notNull(),
    deletedAt: integer('deleted_at', { mode: 'timestamp_ms' }),
  },
  (table) => [index('user_tenant_status_idx').on(table.status)],
);

export const userProfile = sqliteTable('user_profile', {
  userId: text('user_id')
    .primaryKey()
    .references(() => user.id, { onDelete: 'cascade' }),
  ageBand: text('age_band', { enum: AGE_BANDS }).$type<AgeBand>(),
  learnLayout: text('learn_layout', { enum: LEARN_LAYOUTS })
    .$type<LearnLayout>()
    .default('default')
    .notNull(),
  termsAcceptedAt: integer('terms_accepted_at', { mode: 'timestamp_ms' }),
  termsVersion: text('terms_version'),
  createdAt: integer('created_at', { mode: 'timestamp_ms' })
    .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
    .notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' })
    .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
    .$onUpdate(() => /* @__PURE__ */ new Date())
    .notNull(),
});

export const userActivity = sqliteTable(
  'user_activity',
  {
    userId: text('user_id')
      .primaryKey()
      .references(() => user.id, { onDelete: 'cascade' }),
    lastSignInAt: integer('last_sign_in_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (table) => [index('user_activity_last_sign_in_at_idx').on(table.lastSignInAt)],
);

export const rateLimitBucket = sqliteTable(
  'rate_limit_bucket',
  {
    bucketKey: text('bucket_key').primaryKey(),
    count: integer('count').notNull(),
    windowEndAt: integer('window_end_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (table) => [index('rate_limit_bucket_window_end_at_idx').on(table.windowEndAt)],
);

export const parentalConsent = sqliteTable(
  'parental_consent',
  {
    userId: text('user_id')
      .primaryKey()
      .references(() => user.id, { onDelete: 'cascade' }),
    status: text('status', { enum: PARENTAL_CONSENT_STATUSES })
      .$type<ParentalConsentStatus>()
      .notNull(),
    noticeVersion: text('notice_version').notNull(),
    tokenHash: text('token_hash'),
    requestedAt: integer('requested_at', { mode: 'timestamp_ms' }).notNull(),
    expiresAt: integer('expires_at', { mode: 'timestamp_ms' }),
    confirmedAt: integer('confirmed_at', { mode: 'timestamp_ms' }),
    followUpDueAt: integer('follow_up_due_at', { mode: 'timestamp_ms' }),
    followUpSentAt: integer('follow_up_sent_at', { mode: 'timestamp_ms' }),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (table) => [
    index('parental_consent_status_expires_idx').on(table.status, table.expiresAt),
    index('parental_consent_followup_idx').on(
      table.status,
      table.followUpSentAt,
      table.followUpDueAt,
    ),
  ],
);

export const feedbackThread = sqliteTable(
  'feedback_thread',
  {
    id: text('id')
      .primaryKey()
      .$defaultFn(() => createEntityId('feedbackThread')),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    topic: text('topic', { enum: FEEDBACK_TOPICS })
      .$type<FeedbackTopic>()
      .default('feedback')
      .notNull(),
    status: text('status', { enum: FEEDBACK_THREAD_STATUSES })
      .$type<FeedbackThreadStatus>()
      .default('open')
      .notNull(),
    notifyByEmail: integer('notify_by_email', { mode: 'boolean' }).default(false).notNull(),
    notifyOptInAt: integer('notify_opt_in_at', { mode: 'timestamp_ms' }),
    preserved: integer('preserved', { mode: 'boolean' }).default(false).notNull(),
    messageCount: integer('message_count').default(0).notNull(),
    lastMessageAt: integer('last_message_at', { mode: 'timestamp_ms' }).notNull(),
    lastSenderRole: text('last_sender_role', { enum: FEEDBACK_SENDER_ROLES })
      .$type<FeedbackSenderRole>()
      .notNull(),
    lastReplyEmailSentAt: integer('last_reply_email_sent_at', { mode: 'timestamp_ms' }),
    adminReadAt: integer('admin_read_at', { mode: 'timestamp_ms' }),
    userReadAt: integer('user_read_at', { mode: 'timestamp_ms' }),
    closedAt: integer('closed_at', { mode: 'timestamp_ms' }),
    createdAt: integer('created_at', { mode: 'timestamp_ms' })
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
      .notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' })
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
      .notNull(),
  },
  (table) => [
    index('feedback_thread_user_last_msg_idx').on(table.userId, table.lastMessageAt),
    index('feedback_thread_admin_triage_idx').on(
      table.status,
      table.lastSenderRole,
      table.lastMessageAt,
    ),
    index('feedback_thread_retention_idx').on(table.preserved, table.lastMessageAt),
  ],
);

export const feedbackMessage = sqliteTable(
  'feedback_message',
  {
    id: text('id')
      .primaryKey()
      .$defaultFn(() => createEntityId('feedbackMessage')),
    threadId: text('thread_id')
      .notNull()
      .references(() => feedbackThread.id, { onDelete: 'cascade' }),
    senderRole: text('sender_role', { enum: FEEDBACK_SENDER_ROLES })
      .$type<FeedbackSenderRole>()
      .notNull(),
    senderUserId: text('sender_user_id').references(() => user.id, { onDelete: 'set null' }),
    body: text('body').notNull(),
    redactedAt: integer('redacted_at', { mode: 'timestamp_ms' }),
    createdAt: integer('created_at', { mode: 'timestamp_ms' })
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
      .notNull(),
  },
  (table) => [
    index('feedback_message_thread_created_idx').on(table.threadId, table.createdAt, table.id),
    index('feedback_message_sender_user_id_idx').on(table.senderUserId),
  ],
);

export const controlSetting = sqliteTable(
  'control_setting',
  {
    key: text('key').primaryKey(),
    value: text('value').notNull(),
    updatedBy: text('updated_by').references(() => user.id, { onDelete: 'set null' }),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' })
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
      .notNull(),
  },
  (table) => [index('control_setting_updated_by_idx').on(table.updatedBy)],
);

export const userRoleRelations = relations(userRole, ({ one }) => ({
  user: one(user, {
    fields: [userRole.userId],
    references: [user.id],
  }),
  granter: one(user, {
    fields: [userRole.grantedBy],
    references: [user.id],
  }),
}));

export const userTenantRelations = relations(userTenant, ({ one }) => ({
  user: one(user, {
    fields: [userTenant.userId],
    references: [user.id],
  }),
}));

export const userProfileRelations = relations(userProfile, ({ one }) => ({
  user: one(user, {
    fields: [userProfile.userId],
    references: [user.id],
  }),
}));

export const userActivityRelations = relations(userActivity, ({ one }) => ({
  user: one(user, {
    fields: [userActivity.userId],
    references: [user.id],
  }),
}));

export const parentalConsentRelations = relations(parentalConsent, ({ one }) => ({
  user: one(user, {
    fields: [parentalConsent.userId],
    references: [user.id],
  }),
}));

export const feedbackThreadRelations = relations(feedbackThread, ({ one, many }) => ({
  user: one(user, {
    fields: [feedbackThread.userId],
    references: [user.id],
  }),
  messages: many(feedbackMessage),
}));

export const feedbackMessageRelations = relations(feedbackMessage, ({ one }) => ({
  thread: one(feedbackThread, {
    fields: [feedbackMessage.threadId],
    references: [feedbackThread.id],
  }),
  sender: one(user, {
    fields: [feedbackMessage.senderUserId],
    references: [user.id],
  }),
}));

export const controlSettingRelations = relations(controlSetting, ({ one }) => ({
  updater: one(user, {
    fields: [controlSetting.updatedBy],
    references: [user.id],
  }),
}));

export type UserRoleRow = typeof userRole.$inferSelect;
export type RoleAuditLogRow = typeof roleAuditLog.$inferSelect;
export type UserTenantRow = typeof userTenant.$inferSelect;
export type UserProfileRow = typeof userProfile.$inferSelect;
export type NewUserProfileRow = typeof userProfile.$inferInsert;
export type UserActivityRow = typeof userActivity.$inferSelect;
export type RateLimitBucketRow = typeof rateLimitBucket.$inferSelect;
export type ParentalConsentRow = typeof parentalConsent.$inferSelect;
export type NewParentalConsentRow = typeof parentalConsent.$inferInsert;
export type FeedbackThreadRow = typeof feedbackThread.$inferSelect;
export type NewFeedbackThreadRow = typeof feedbackThread.$inferInsert;
export type FeedbackMessageRow = typeof feedbackMessage.$inferSelect;
export type NewFeedbackMessageRow = typeof feedbackMessage.$inferInsert;
export type ControlSettingRow = typeof controlSetting.$inferSelect;
