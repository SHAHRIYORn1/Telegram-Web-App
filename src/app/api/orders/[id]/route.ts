import { NextResponse } from "next/server";
import { ensureSchema, getPool } from "@/lib/db";
import { getRequestUser, sendTelegramMessage } from "@/lib/telegram";
import { isAdmin as isDbAdmin } from "@/lib/admins";

const VALID_STATUSES = [
  "new",
  "preparing",
  "delivering",
  "delivered",
  "cancelled",
] as const;

const STATUS_MESSAGES: Record<string, string> = {
  preparing: "👨‍🍳 Buyurtmangiz #ID hozir tayyorlanmoqda!",
  delivering: "🚚 Buyurtmangiz #ID yo'lga chiqdi! Kuryer tez orada yetib boradi.",
  delivered: "✅ Buyurtmangiz #ID yetkazib berildi! Yoqimli ishtaha, Olaja To'rt Markazini tanlaganingiz uchun rahmat!",
  cancelled: "❌ Buyurtmangiz #ID bekor qilindi.",
};

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { effectiveUserId } = getRequestUser(req);
    if (!(await isDbAdmin(effectiveUserId))) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { id } = await context.params;
    const orderId = Number(id);
    if (!Number.isFinite(orderId)) {
      return NextResponse.json({ error: "Invalid order ID" }, { status: 400 });
    }

    const body = await req.json();
    const status = String(body.status || "");
    if (!VALID_STATUSES.includes(status as (typeof VALID_STATUSES)[number])) {
      return NextResponse.json({ error: "Invalid status" }, { status: 400 });
    }

    await ensureSchema();
    const pool = getPool();

    const existing = await pool.query(`SELECT id, status, telegram_user_id FROM orders WHERE id = $1`, [orderId]);
    if (existing.rowCount === 0) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }
    const current = existing.rows[0].status as string;
    if (current === "delivered" || current === "cancelled") {
      return NextResponse.json({ error: "Order already finalized" }, { status: 409 });
    }
    if (status === current) {
      return NextResponse.json({ order: existing.rows[0], unchanged: true });
    }

    // simple allowed transitions
    const allowed: Record<string, string[]> = {
      new: ["preparing", "delivering", "delivered", "cancelled"],
      preparing: ["delivering", "delivered", "cancelled"],
      delivering: ["delivered", "cancelled"],
    };
    if (!(allowed[current] || []).includes(status)) {
      return NextResponse.json({ error: "Invalid status transition" }, { status: 400 });
    }

    const res = await pool.query(
      `UPDATE orders SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING *`,
      [status, orderId]
    );

    const updated = res.rows[0];
    const msgTemplate = STATUS_MESSAGES[status];
    if (msgTemplate && updated.telegram_user_id && Number(updated.telegram_user_id) !== 999000111) {
      const text = msgTemplate.replace("#ID", `#${updated.id}`);
      sendTelegramMessage(updated.telegram_user_id, text).catch(() => {});
    }

    return NextResponse.json({ order: updated });
  } catch (err) {
    console.error("PATCH /api/orders/[id] error:", err);
    return NextResponse.json({ error: "Database error" }, { status: 500 });
  }
}
