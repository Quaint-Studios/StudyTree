import { eq } from 'drizzle-orm';
import type { ControlDb } from '#lib/server/db/control/client.ts';
import { userActivity } from '#lib/server/db/control/schema.ts';

/**
 * Records the latest sign-in timestamp for a user in the Control Plane database.
 */
export async function recordUserSignIn(
  db: ControlDb,
  userId: string,
  now: Date = new Date(),
): Promise<void> {
  await db
    .insert(userActivity)
    .values({
      userId,
      lastSignInAt: now,
    })
    .onConflictDoUpdate({
      target: userActivity.userId,
      set: {
        lastSignInAt: now,
      },
    });
}

/**
 * Reads the stored last sign-in timestamp for a user, or null when not yet recorded.
 */
export async function getUserLastSignInAt(db: ControlDb, userId: string): Promise<Date | null> {
  const [row] = await db
    .select({ lastSignInAt: userActivity.lastSignInAt })
    .from(userActivity)
    .where(eq(userActivity.userId, userId))
    .limit(1);

  return row?.lastSignInAt ?? null;
}
