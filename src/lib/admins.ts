import { ensureSchema, getPool } from "./db";
import { isAdminUser } from "./telegram";

export type AdminRole = "super" | "sub";

export interface AdminEntry {
  telegramUserId: number;
  role: AdminRole;
  addedBy: number | null;
  createdAt: string;
  firstName?: string;
  username?: string;
}

export async function getAdmins(): Promise<AdminEntry[]> {
  await ensureSchema();
  const pool = getPool();
  const r = await pool.query(
    `SELECT a.telegram_user_id, a.role, a.added_by, a.created_at,
            b.first_name, b.username
     FROM admins a
     LEFT JOIN bot_users b ON b.telegram_user_id = a.telegram_user_id
     ORDER BY (a.role = 'super') DESC, a.created_at ASC`
  );
  return r.rows.map((row) => ({
    telegramUserId: Number(row.telegram_user_id),
    role: row.role === "super" ? "super" : "sub",
    addedBy: row.added_by ? Number(row.added_by) : null,
    createdAt: new Date(row.created_at).toISOString(),
    firstName: row.first_name || "",
    username: row.username || "",
  }));
}

export async function getAdminRole(telegramUserId?: number | null): Promise<AdminRole | null> {
  if (!telegramUserId) return null;
  if (isAdminUser(telegramUserId)) return "super"; // env owner always wins
  await ensureSchema();
  const pool = getPool();
  const r = await pool.query<{ role: string }>(
    `SELECT role FROM admins WHERE telegram_user_id = $1 LIMIT 1`,
    [telegramUserId]
  );
  const role = r.rows[0]?.role;
  return role === "super" || role === "sub" ? role : null;
}

export async function isAdmin(telegramUserId?: number | null): Promise<boolean> {
  return (await getAdminRole(telegramUserId)) !== null;
}

export async function isSuperAdmin(telegramUserId?: number | null): Promise<boolean> {
  return (await getAdminRole(telegramUserId)) === "super";
}

export async function addAdmin(
  telegramUserId: number,
  role: AdminRole,
  addedBy: number
): Promise<AdminEntry> {
  await ensureSchema();
  const pool = getPool();
  const r = await pool.query(
    `INSERT INTO admins (telegram_user_id, role, added_by)
     VALUES ($1, $2, $3)
     ON CONFLICT (telegram_user_id) DO UPDATE SET role = EXCLUDED.role, added_by = EXCLUDED.added_by
     RETURNING telegram_user_id, role, added_by, created_at`,
    [telegramUserId, role, addedBy]
  );
  const row = r.rows[0];
  return {
    telegramUserId: Number(row.telegram_user_id),
    role: row.role === "super" ? "super" : "sub",
    addedBy: row.added_by ? Number(row.added_by) : null,
    createdAt: new Date(row.created_at).toISOString(),
  };
}

export async function removeAdmin(telegramUserId: number): Promise<boolean> {
  await ensureSchema();
  const pool = getPool();
  const r = await pool.query(
    `DELETE FROM admins WHERE telegram_user_id = $1 AND role != 'super'`,
    [telegramUserId]
  );
  return (r.rowCount || 0) > 0;
}
