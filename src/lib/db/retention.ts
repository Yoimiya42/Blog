/**
 * Deletes records that are kept only for a short time (ADR-0043). Every rate
 * limit window is at most one minute, so a day-old row is never read again;
 * expired sign-in codes and sessions are never valid again.
 */
export const RATE_LIMIT_RETENTION_MS = 24 * 60 * 60 * 1000;

export interface PurgeResult {
  rateLimits: number;
  verifications: number;
  sessions: number;
}

export async function purgeExpiredRecords(
  db: D1Database,
  now: Date = new Date(),
): Promise<PurgeResult> {
  // Better Auth stores its dates as ISO-8601 text (migration 0005), which
  // sorts in time order; `last_request` is epoch milliseconds.
  const expiry = now.toISOString();
  const [rateLimits, verifications, sessions] = await db.batch([
    db
      .prepare("DELETE FROM rate_limit WHERE last_request < ?1")
      .bind(now.getTime() - RATE_LIMIT_RETENTION_MS),
    db.prepare("DELETE FROM verification WHERE expires_at < ?1").bind(expiry),
    db.prepare("DELETE FROM session WHERE expires_at < ?1").bind(expiry),
  ]);

  return {
    rateLimits: rateLimits.meta.changes,
    verifications: verifications.meta.changes,
    sessions: sessions.meta.changes,
  };
}
