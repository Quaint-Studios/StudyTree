import { sql } from 'drizzle-orm';
import { index, integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import {
  AGE_BANDS,
  LEARN_LAYOUTS,
  type AgeBand,
  type LearnLayout,
} from '#lib/domain/auth/index.ts';
import {
  CHILD_AVATAR_COLORS,
  CHILD_AVATAR_ICONS,
  CHILD_EXIT_LOCK_MODES,
  type ChildAvatarColor,
  type ChildAvatarIcon,
  type ChildExitLockMode,
} from '#lib/domain/family/index.ts';
import {
  LESSON_COMPLETION_TIERS,
  LESSON_PRACTICE_MODES,
  LESSON_PROGRESS_STATUSES,
  type LessonCompletionTier,
  type LessonPracticeMode,
  type LessonProgressStatus,
} from '#lib/domain/progress/index.ts';

/**
 * Isolated per-user Tenant DB schema.
 * Private learner tables (such as lesson progress, mastery, and exercise attempts) live
 * alongside learner_profile in this database, decoupled from Control Plane auth state and
 * any opt-in competition storage.
 */
export const learnerProfile = sqliteTable('learner_profile', {
  userId: text('user_id').primaryKey(),
  ageBand: text('age_band', { enum: AGE_BANDS }).$type<AgeBand>().notNull(),
  guardianConfirmed: integer('guardian_confirmed', { mode: 'boolean' }).default(false).notNull(),
  learnLayout: text('learn_layout', { enum: LEARN_LAYOUTS })
    .$type<LearnLayout>()
    .default('default')
    .notNull(),
  createdAt: integer('created_at', { mode: 'timestamp_ms' })
    .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
    .notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' })
    .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
    .$onUpdate(() => /* @__PURE__ */ new Date())
    .notNull(),
});

export const lessonProgress = sqliteTable(
  'lesson_progress',
  {
    profileId: text('profile_id').notNull(),
    lessonId: text('lesson_id').notNull(),
    status: text('status', { enum: LESSON_PROGRESS_STATUSES })
      .$type<LessonProgressStatus>()
      .notNull(),
    sessionsCompleted: integer('sessions_completed').notNull().default(0),
    bestTier: text('best_tier', { enum: LESSON_COMPLETION_TIERS })
      .$type<LessonCompletionTier>()
      .notNull(),
    lastTier: text('last_tier', { enum: LESSON_COMPLETION_TIERS })
      .$type<LessonCompletionTier>()
      .notNull(),
    lastMode: text('last_mode', { enum: LESSON_PRACTICE_MODES })
      .$type<LessonPracticeMode>()
      .notNull(),
    lastCompletedAt: integer('last_completed_at', { mode: 'timestamp_ms' }).notNull(),
    createdAt: integer('created_at', { mode: 'timestamp_ms' })
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
      .notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' })
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.profileId, table.lessonId] }),
    index('lesson_progress_updated_at_idx').on(table.updatedAt),
  ],
);

export const childProfile = sqliteTable('child_profile', {
  id: text('id').primaryKey(),
  nickname: text('nickname').notNull(),
  avatarIcon: text('avatar_icon', { enum: CHILD_AVATAR_ICONS }).$type<ChildAvatarIcon>().notNull(),
  avatarColor: text('avatar_color', { enum: CHILD_AVATAR_COLORS })
    .$type<ChildAvatarColor>()
    .notNull(),
  ageBand: text('age_band').default('under_13').notNull(),
  createdAt: integer('created_at', { mode: 'timestamp_ms' })
    .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
    .notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' })
    .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
    .$onUpdate(() => /* @__PURE__ */ new Date())
    .notNull(),
});

export const familySettings = sqliteTable('family_settings', {
  userId: text('user_id').primaryKey(),
  childExitLock: text('child_exit_lock', { enum: CHILD_EXIT_LOCK_MODES })
    .$type<ChildExitLockMode>()
    .default('password')
    .notNull(),
  allowSiblingSwitch: integer('allow_sibling_switch', { mode: 'boolean' }).default(false).notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' })
    .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
    .$onUpdate(() => /* @__PURE__ */ new Date())
    .notNull(),
});

export type LearnerProfileRow = typeof learnerProfile.$inferSelect;
export type NewLearnerProfileRow = typeof learnerProfile.$inferInsert;
export type LessonProgressRow = typeof lessonProgress.$inferSelect;
export type NewLessonProgressRow = typeof lessonProgress.$inferInsert;
export type ChildProfileRow = typeof childProfile.$inferSelect;
export type NewChildProfileRow = typeof childProfile.$inferInsert;
export type FamilySettingsRow = typeof familySettings.$inferSelect;
export type NewFamilySettingsRow = typeof familySettings.$inferInsert;
