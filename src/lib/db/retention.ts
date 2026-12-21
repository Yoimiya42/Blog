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
  const time = now.getTime();
  const [rateLimits, verifications, sessions] = await db.batch([
    db
      .prepare("DELETE FROM rate_limit WHERE last_request < ?1")
      .bind(time - RATE_LIMIT_RETENTION_MS),
    db.prepare("DELETE FROM verification WHERE expires_at < ?1").bind(time),
    db.prepare("DELETE FROM session WHERE expires_at < ?1").bind(time),
  ]);

  return {
    rateLimits: rateLimits.meta.changes,
    verifications: verifications.meta.changes,
    sessions: sessions.meta.changes,
  };
}
