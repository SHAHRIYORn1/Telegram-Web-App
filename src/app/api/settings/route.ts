import { NextResponse } from "next/server";
import { ensureSchema, getPool } from "@/lib/db";
import { getRequestUser } from "@/lib/telegram";
import { isAdmin as isDbAdmin } from "@/lib/admins";

export async function GET() {
  try {
    await ensureSchema();
    const pool = getPool();
    const res = await pool.query<{ key: string; value: string }>(
      `SELECT key, value FROM settings WHERE key IN ('prepayment_card', 'prepayment_holder')`
    );

    const map = Object.fromEntries(res.rows.map((r) => [r.key, r.value]));
    return NextResponse.json({
      prepayment_card: map.prepayment_card || "8600 0000 0000 0000",
      prepayment_holder: map.prepayment_holder || "TaskinKitob",
    });
  } catch (err) {
    console.error("GET /api/settings error:", err);
    return NextResponse.json({ error: "Database error" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const { effectiveUserId } = getRequestUser(req);
    if (!(await isDbAdmin(effectiveUserId))) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    await ensureSchema();
    const body = await req.json();
    const card = String(body.prepayment_card || "").trim();
    const holder = String(body.prepayment_holder || "").trim();

    const pool = getPool();
    if (card) {
      await pool.query(
        `INSERT INTO settings (key, value) VALUES ('prepayment_card', $1)
         ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
        [card]
      );
    }
    if (holder) {
      await pool.query(
        `INSERT INTO settings (key, value) VALUES ('prepayment_holder', $1)
         ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
        [holder]
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("PATCH /api/settings error:", err);
    return NextResponse.json({ error: "Database error" }, { status: 500 });
  }
}
