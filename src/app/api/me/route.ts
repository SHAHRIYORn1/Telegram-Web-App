import { NextResponse } from "next/server";
import { ensureSchema, getPool } from "@/lib/db";
import { getRequestUser } from "@/lib/telegram";

export async function GET(req: Request) {
  try {
    await ensureSchema();
    const { user, isAdmin, effectiveUserId } = getRequestUser(req);
    let preferredLang: string | null = null;
    try {
      const pool = getPool();
      const r = await pool.query(`SELECT lang FROM bot_users WHERE telegram_user_id = $1 LIMIT 1`, [effectiveUserId]);
      preferredLang = (r.rows[0]?.lang as string) || null;
    } catch {}
    return NextResponse.json({
      user,
      isAdmin,
      effectiveUserId,
      preferredLang,
    });
  } catch (err) {
    console.error("GET /api/me error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
