import { NextResponse } from "next/server";
import { ensureSchema, getPool } from "@/lib/db";
import { getRequestUser, notifyAdminsNewOrder } from "@/lib/telegram";
import { containsBadWord } from "@/lib/badWords";
import {
  DAILY_CAKE_LIMIT,
  getCakesUsedToday,
  getMuteInfo,
  muteUser,
} from "@/lib/moderation";
import { isAdmin as isDbAdmin } from "@/lib/admins";

export async function GET(req: Request) {
  try {
    await ensureSchema();
    const { effectiveUserId } = getRequestUser(req);
    const url = new URL(req.url);
    const scopeAdmin = url.searchParams.get("scope") === "admin";

    if (scopeAdmin && !(await isDbAdmin(effectiveUserId))) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const pool = getPool();
    const ordersRes =
      scopeAdmin && (await isDbAdmin(effectiveUserId))
        ? await pool.query(`SELECT * FROM orders ORDER BY id DESC LIMIT 100`)
        : await pool.query(
            `SELECT * FROM orders WHERE telegram_user_id = $1 ORDER BY id DESC LIMIT 50`,
            [effectiveUserId]
          );

    const orders = ordersRes.rows;
    if (orders.length === 0) {
      return NextResponse.json({ orders: [] });
    }

    const orderIds = orders.map((o) => o.id);
    const itemsRes = await pool.query(
      `SELECT * FROM order_items WHERE order_id = ANY($1::int[]) ORDER BY id ASC`,
      [orderIds]
    );

    const itemsByOrder = new Map<number, typeof itemsRes.rows>();
    for (const item of itemsRes.rows) {
      const list = itemsByOrder.get(item.order_id) || [];
      list.push(item);
      itemsByOrder.set(item.order_id, list);
    }

    const enriched = orders.map((o) => ({
      ...o,
      items: itemsByOrder.get(o.id) || [],
    }));

    return NextResponse.json({ orders: enriched });
  } catch (err) {
    console.error("GET /api/orders error:", err);
    return NextResponse.json({ error: "Database error" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const pool = getPool();
  const client = await pool.connect();

  try {
    await ensureSchema();
    const { user, effectiveUserId } = getRequestUser(req);

    // Only a verified Telegram WebApp user can place an order. Guest IDs cannot bypass limits.
    if (!user) {
      return NextResponse.json({ code: "auth_required", error: "Telegram verification required" }, { status: 403 });
    }

    const mute = await getMuteInfo(effectiveUserId);
    if (mute.muted) {
      return NextResponse.json(
        { code: "muted", error: "User muted", mutedUntil: mute.mutedUntil },
        { status: 403 }
      );
    }

    const body = await req.json();

    const customerName = String(body.customer_name || "").trim();
    const phone = String(body.phone || "").trim();
    const address = String(body.address || "").trim();
    const comment = String(body.comment || "").trim();
    const paymentMethod =
      body.payment_method === "prepayment" ? "prepayment" : "cash_on_delivery";
    const items = Array.isArray(body.items) ? body.items : [];

    if (!customerName || !phone || !address || items.length === 0) {
      return NextResponse.json({ error: "Missing required order fields" }, { status: 400 });
    }

    // Profanity filter: one hit = automatic 5-day bot mute.
    const bad = containsBadWord(customerName, address, comment);
    if (bad) {
      const info = await muteUser(effectiveUserId, `order text: ${bad}`);
      return NextResponse.json(
        { code: "bad_words", error: "Inappropriate language", mutedUntil: info.mutedUntil },
        { status: 403 }
      );
    }

    // Look up authoritative product prices from DB
    const productIds = items
      .map((i: { productId: number }) => Number(i.productId))
      .filter((id: number) => Number.isFinite(id));

    const prodRes = await client.query<{
      id: number;
      name_uz: string;
      price: number;
    }>(`SELECT id, name_uz, price FROM products WHERE id = ANY($1::int[])`, [
      productIds,
    ]);

    const prodMap = new Map(prodRes.rows.map((p) => [p.id, p]));
    const resolvedItems: {
      product_id: number;
      product_name: string;
      unit_price: number;
      quantity: number;
    }[] = [];

    let totalAmount = 0;
    for (const rawItem of items) {
      const pid = Number(rawItem.productId);
      const qty = Math.max(1, Math.min(50, Math.round(Number(rawItem.quantity) || 1)));
      const product = prodMap.get(pid);
      if (!product) continue;
      totalAmount += product.price * qty;
      resolvedItems.push({
        product_id: product.id,
        product_name: product.name_uz,
        unit_price: product.price,
        quantity: qty,
      });
    }

    if (resolvedItems.length === 0) {
      return NextResponse.json({ error: "No valid items in order" }, { status: 400 });
    }

    // Max 3 cakes per verified user per calendar day.
    const requestedQty = resolvedItems.reduce((sum, i) => sum + i.quantity, 0);
    const usedToday = await getCakesUsedToday(effectiveUserId);
    if (usedToday + requestedQty > DAILY_CAKE_LIMIT) {
      return NextResponse.json(
        {
          code: "order_limit",
          error: "Daily cake limit reached",
          limit: DAILY_CAKE_LIMIT,
          used: usedToday,
          remaining: Math.max(0, DAILY_CAKE_LIMIT - usedToday),
        },
        { status: 429 }
      );
    }

    await client.query("BEGIN");

    const orderInsert = await client.query(
      `INSERT INTO orders (telegram_user_id, telegram_username, customer_name, phone, address, comment, payment_method, status, total_amount)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'new', $8)
       RETURNING *`,
      [
        effectiveUserId,
        user?.username || "",
        customerName,
        phone,
        address,
        comment,
        paymentMethod,
        totalAmount,
      ]
    );

    const newOrder = orderInsert.rows[0];

    for (const item of resolvedItems) {
      await client.query(
        `INSERT INTO order_items (order_id, product_id, product_name, unit_price, quantity)
         VALUES ($1, $2, $3, $4, $5)`,
        [
          newOrder.id,
          item.product_id,
          item.product_name,
          item.unit_price,
          item.quantity,
        ]
      );
    }

    await client.query("COMMIT");

    // Send instant "DIQQAT! YANGI BUYURTMA" message to admin(s) via the main bot
    await notifyAdminsNewOrder({
      id: newOrder.id,
      customer_name: customerName,
      telegram_username: user?.username || "",
      telegram_user_id: effectiveUserId,
      phone,
      address,
      comment,
      payment_method: paymentMethod,
      total_amount: totalAmount,
      items: resolvedItems,
    });

    return NextResponse.json(
      { order: { ...newOrder, items: resolvedItems } },
      { status: 201 }
    );
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("POST /api/orders error:", err);
    return NextResponse.json({ error: "Failed to create order" }, { status: 500 });
  } finally {
    client.release();
  }
}
