import { ensureSchema, getPool } from "./db";

export const DAILY_CAKE_LIMIT = 3;
export const MUTE_DAYS = 5;

export interface MuteInfo {
  muted: boolean;
  mutedUntil: string | null;
  reason: string;
}

export async function getMuteInfo(telegramUserId: number): Promise<MuteInfo> {
  await ensureSchema();
  const pool = getPool();
  const r = await pool.query<{ muted_until: Date; reason: string }>(
    `SELECT muted_until, reason FROM muted_users
     WHERE telegram_user_id = $1 AND muted_until > NOW() LIMIT 1`,
    [telegramUserId]
  );
  const row = r.rows[0];
  if (!row) return { muted: false, mutedUntil: null, reason: "" };
  return {
    muted: true,
    mutedUntil: new Date(row.muted_until).toISOString(),
    reason: row.reason || "",
  };
}

export async function muteUser(
  telegramUserId: number,
  reason: string,
  createdBy?: number,
  days: number = MUTE_DAYS
): Promise<MuteInfo> {
  await ensureSchema();
  const pool = getPool();
  const until = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
  await pool.query(
    `INSERT INTO muted_users (telegram_user_id, reason, muted_until, created_by, created_at)
     VALUES ($1, $2, $3, $4, NOW())
     ON CONFLICT (telegram_user_id) DO UPDATE SET
       reason = EXCLUDED.reason,
       muted_until = EXCLUDED.muted_until,
       created_by = EXCLUDED.created_by,
       created_at = NOW()`,
    [telegramUserId, reason.slice(0, 300), until, createdBy || null]
  );
  return { muted: true, mutedUntil: until, reason };
}

export async function unmuteUser(telegramUserId: number): Promise<boolean> {
  await ensureSchema();
  const pool = getPool();
  const r = await pool.query(
    `DELETE FROM muted_users WHERE telegram_user_id = $1`,
    [telegramUserId]
  );
  return (r.rowCount || 0) > 0;
}

export async function getMutedUsers() {
  await ensureSchema();
  const pool = getPool();
  const r = await pool.query(
    `SELECT m.telegram_user_id, m.reason, m.muted_until, m.created_at,
            b.first_name, b.username
     FROM muted_users m
     LEFT JOIN bot_users b ON b.telegram_user_id = m.telegram_user_id
     WHERE m.muted_until > NOW()
     ORDER BY m.muted_until DESC`
  );
  return r.rows.map((row) => ({
    telegramUserId: Number(row.telegram_user_id),
    firstName: row.first_name || "",
    username: row.username || "",
    reason: row.reason || "",
    mutedUntil: new Date(row.muted_until).toISOString(),
  }));
}

/** Cakes already ordered today by a user (cancelled orders don't count). */
export async function getCakesUsedToday(telegramUserId: number): Promise<number> {
  await ensureSchema();
  const pool = getPool();
  const r = await pool.query<{ used: string }>(
    `SELECT COALESCE(SUM(oi.quantity), 0)::text AS used
     FROM orders o
     JOIN order_items oi ON oi.order_id = o.id
     WHERE o.telegram_user_id = $1
       AND o.created_at >= CURRENT_DATE
       AND o.status != 'cancelled'`,
    [telegramUserId]
  );
  return parseInt(r.rows[0]?.used || "0", 10) || 0;
}
