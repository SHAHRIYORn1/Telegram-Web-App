import { NextResponse } from "next/server";
import { ensureSchema, getPool } from "@/lib/db";
import { getRequestUser } from "@/lib/telegram";

export async function GET(req: Request) {
  try {
    await ensureSchema();
    const { effectiveUserId } = getRequestUser(req);
    const pool = getPool();
    const res = await pool.query<{ product_id: number }>(
      `SELECT product_id FROM favorites WHERE telegram_user_id = $1`,
      [effectiveUserId]
    );
    return NextResponse.json({
      favoriteIds: res.rows.map((r) => r.product_id),
    });
  } catch (err) {
    console.error("GET /api/favorites error:", err);
    return NextResponse.json({ error: "Database error" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    await ensureSchema();
    const { effectiveUserId } = getRequestUser(req);
    const body = await req.json();
    const productId = Number(body.productId);
    if (!Number.isFinite(productId)) {
      return NextResponse.json({ error: "Invalid productId" }, { status: 400 });
    }

    const pool = getPool();
    const existing = await pool.query(
      `SELECT 1 FROM favorites WHERE telegram_user_id = $1 AND product_id = $2`,
      [effectiveUserId, productId]
    );

    let saved = false;
    if (existing.rowCount && existing.rowCount > 0) {
      await pool.query(
        `DELETE FROM favorites WHERE telegram_user_id = $1 AND product_id = $2`,
        [effectiveUserId, productId]
      );
      saved = false;
    } else {
      await pool.query(
        `INSERT INTO favorites (telegram_user_id, product_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
        [effectiveUserId, productId]
      );
      saved = true;
    }

    return NextResponse.json({ saved, productId });
  } catch (err) {
    console.error("POST /api/favorites error:", err);
    return NextResponse.json({ error: "Database error" }, { status: 500 });
  }
}
