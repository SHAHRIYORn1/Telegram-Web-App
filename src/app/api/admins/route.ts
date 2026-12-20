import { NextResponse } from "next/server";
import { ensureSchema, getPool } from "@/lib/db";
import { getRequestUser } from "@/lib/telegram";
import {
  addAdmin,
  getAdmins,
  isAdmin,
  isSuperAdmin,
  removeAdmin,
  type AdminRole,
} from "@/lib/admins";
import { getMutedUsers, unmuteUser } from "@/lib/moderation";

export async function GET(req: Request) {
  try {
    await ensureSchema();
    const { effectiveUserId } = getRequestUser(req);
    if (!(await isAdmin(effectiveUserId))) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const pool = getPool();
    const statsRes = await pool.query<{
      total_users: string;
      active_today: string;
      muted_count: string;
      admins_count: string;
      total_orders: string;
      orders_today: string;
    }>(`
      SELECT
        (SELECT COUNT(*) FROM bot_users)::text AS total_users,
        (SELECT COUNT(*) FROM bot_users WHERE updated_at >= CURRENT_DATE)::text AS active_today,
        (SELECT COUNT(*) FROM muted_users WHERE muted_until > NOW())::text AS muted_count,
        (SELECT COUNT(*) FROM admins)::text AS admins_count,
        (SELECT COUNT(*) FROM orders)::text AS total_orders,
        (SELECT COUNT(*) FROM orders WHERE created_at >= CURRENT_DATE)::text AS orders_today
    `);
    const s = statsRes.rows[0];

    return NextResponse.json({
      admins: await getAdmins(),
      mutedUsers: await getMutedUsers(),
      isSuperAdmin: await isSuperAdmin(effectiveUserId),
      stats: {
        totalUsers: parseInt(s?.total_users || "0", 10) || 0,
        activeToday: parseInt(s?.active_today || "0", 10) || 0,
        mutedCount: parseInt(s?.muted_count || "0", 10) || 0,
        adminsCount: parseInt(s?.admins_count || "0", 10) || 0,
        totalOrders: parseInt(s?.total_orders || "0", 10) || 0,
        ordersToday: parseInt(s?.orders_today || "0", 10) || 0,
      },
    });
  } catch (err) {
    console.error("GET /api/admins error:", err);
    return NextResponse.json({ error: "Database error" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    await ensureSchema();
    const { effectiveUserId } = getRequestUser(req);
    if (!(await isAdmin(effectiveUserId))) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await req.json();
    const action = String(body.action || "add");

    if (action === "unmute") {
      const target = Number(body.telegramUserId);
      if (!Number.isFinite(target) || target <= 0) {
        return NextResponse.json({ error: "Invalid user ID" }, { status: 400 });
      }
      await unmuteUser(target);
      return NextResponse.json({ ok: true });
    }

    if (action !== "add") {
      return NextResponse.json({ error: "Invalid action" }, { status: 400 });
    }

    // Only the owner (super admin) can add new admins.
    if (!(await isSuperAdmin(effectiveUserId))) {
      return NextResponse.json({ error: "Only super admin can add admins" }, { status: 403 });
    }

    const target = Number(body.telegramUserId);
    const role: AdminRole = body.role === "super" ? "super" : "sub";
    if (!Number.isFinite(target) || target <= 0) {
      return NextResponse.json({ error: "Invalid Telegram ID" }, { status: 400 });
    }

    const entry = await addAdmin(target, role, effectiveUserId);
    return NextResponse.json({ admin: entry });
  } catch (err) {
    console.error("POST /api/admins error:", err);
    return NextResponse.json({ error: "Database error" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    await ensureSchema();
    const { effectiveUserId } = getRequestUser(req);
    if (!(await isSuperAdmin(effectiveUserId))) {
      return NextResponse.json({ error: "Only super admin can remove admins" }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const target = Number(body.telegramUserId);
    if (!Number.isFinite(target) || target <= 0) {
      return NextResponse.json({ error: "Invalid Telegram ID" }, { status: 400 });
    }
    const removed = await removeAdmin(target);
    return NextResponse.json({ ok: removed });
  } catch (err) {
    console.error("DELETE /api/admins error:", err);
    return NextResponse.json({ error: "Database error" }, { status: 500 });
  }
}
