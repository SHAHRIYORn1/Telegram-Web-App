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

const STATUS_MESSAGES: Record<string, { uz: string; uz_cyrl: string; ru: string }> = {
  preparing: {
    uz: "?? Buyurtmangiz #ID tayyorlanmoqda!",
    uz_cyrl: "?? ??????????? #ID ?????????????!",
    ru: "?? ??? ????? #ID ?????????!",
  },
  delivering: {
    uz: "?? Buyurtmangiz #ID yo'lga chiqdi! Kuryer tez orada yetib boradi.",
    uz_cyrl: "?? ??????????? #ID ????? ?????! ?????? ??? ????? ???? ??????.",
    ru: "?? ??? ????? #ID ? ????! ?????? ????? ????????.",
  },
  delivered: {
    uz: "? Buyurtmangiz #ID yetkazib berildi! TaskinKitobni tanlaganingiz uchun rahmat. Yoqimli o'qish tilaymiz!",
    uz_cyrl: "? ??????????? #ID ??????? ???????! TaskinKitob?? ????????????? ???? ??????. ?????? ???? ????????!",
    ru: "? ??? ????? #ID ?????????! ???????, ??? ??????? TaskinKitob. ????????? ??????!",
  },
  cancelled: {
    uz: "? Buyurtmangiz #ID bekor qilindi.",
    uz_cyrl: "? ??????????? #ID ????? ???????.",
    ru: "? ??? ????? #ID ???????.",
  },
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
      const uid = Number(updated.telegram_user_id);
      const langRes = await pool.query<{ lang: string }>(`SELECT lang FROM bot_users WHERE telegram_user_id = $1 LIMIT 1`, [uid]);
      const lang = (langRes.rows[0]?.lang || "uz") as "uz" | "uz_cyrl" | "ru";
      const pick = msgTemplate[lang] || msgTemplate.uz;
      const text = pick.replace("#ID", `#${updated.id}`);
      sendTelegramMessage(uid, text).catch(() => {});
    }

    return NextResponse.json({ order: updated });
  } catch (err) {
    console.error("PATCH /api/orders/[id] error:", err);
    return NextResponse.json({ error: "Database error" }, { status: 500 });
  }
}
