import { sql } from 'drizzle-orm';
import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import {
  AGE_BANDS,
  LEARN_LAYOUTS,
  type AgeBand,
  type LearnLayout,
} from '#lib/domain/auth/index.ts';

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

export type LearnerProfileRow = typeof learnerProfile.$inferSelect;
export type NewLearnerProfileRow = typeof learnerProfile.$inferInsert;
