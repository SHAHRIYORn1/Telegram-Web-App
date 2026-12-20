import { NextResponse } from "next/server";
import { ensureSchema, getPool } from "@/lib/db";
import { getRequestUser } from "@/lib/telegram";
import { getAdminRole } from "@/lib/admins";
import {
  DAILY_CAKE_LIMIT,
  getCakesUsedToday,
  getMuteInfo,
} from "@/lib/moderation";

export async function GET(req: Request) {
  try {
    await ensureSchema();
    const { user, effectiveUserId } = getRequestUser(req);
    const pool = getPool();

    let preferredLang: string | null = null;
    try {
      const r = await pool.query(
        `SELECT lang FROM bot_users WHERE telegram_user_id = $1 LIMIT 1`,
        [effectiveUserId]
      );
      preferredLang = (r.rows[0]?.lang as string) || null;
    } catch {}

    const role = await getAdminRole(effectiveUserId);
    const mute = await getMuteInfo(effectiveUserId);
    const usedToday = await getCakesUsedToday(effectiveUserId);

    return NextResponse.json({
      user,
      isAdmin: role !== null,
      isSuperAdmin: role === "super",
      role,
      effectiveUserId,
      preferredLang,
      muted: mute.muted,
      mutedUntil: mute.mutedUntil,
      muteReason: mute.reason,
      cakeLimit: {
        max: DAILY_CAKE_LIMIT,
        used: usedToday,
        remaining: Math.max(0, DAILY_CAKE_LIMIT - usedToday),
      },
    });
  } catch (err) {
    console.error("GET /api/me error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
