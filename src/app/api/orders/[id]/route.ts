import { NextResponse } from "next/server";
import { ensureSchema, getPool } from "@/lib/db";
import { getRequestUser, sendTelegramMessage } from "@/lib/telegram";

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
  delivered: "✅ Buyurtmangiz #ID olib borib berildi! Yoqimli ishtaha, Olaja To'rt Markazini tanlaganingiz uchun rahmat!",
  cancelled: "❌ Buyurtmangiz #ID bekor qilindi.",
};

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { isAdmin } = getRequestUser(req);
    if (!isAdmin) {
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

    const res = await pool.query(
      `UPDATE orders SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING *`,
      [status, orderId]
    );

    if (res.rowCount === 0) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const updated = res.rows[0];
    const msgTemplate = STATUS_MESSAGES[status];
    if (msgTemplate && updated.telegram_user_id && Number(updated.telegram_user_id) !== 999000111) {
      const text = msgTemplate.replace("#ID", `#${updated.id}`);
      await sendTelegramMessage(updated.telegram_user_id, text);
    }

    return NextResponse.json({ order: updated });
  } catch (err) {
    console.error("PATCH /api/orders/[id] error:", err);
    return NextResponse.json({ error: "Database error" }, { status: 500 });
  }
}
