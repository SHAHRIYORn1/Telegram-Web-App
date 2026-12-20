import { NextResponse } from "next/server";
import { ensureSchema, getPool } from "@/lib/db";
import { getRequestUser } from "@/lib/telegram";
import { isAdmin as isDbAdmin } from "@/lib/admins";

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
    const productId = Number(id);
    if (!Number.isFinite(productId)) {
      return NextResponse.json({ error: "Invalid ID" }, { status: 400 });
    }

    await ensureSchema();
    const body = await req.json();
    const pool = getPool();

    const updates: string[] = [];
    const values: unknown[] = [];
    let idx = 1;

    if (typeof body.is_available === "boolean") {
      updates.push(`is_available = $${idx++}`);
      values.push(body.is_available);
    }
    if (typeof body.is_featured === "boolean") {
      updates.push(`is_featured = $${idx++}`);
      values.push(body.is_featured);
    }
    if (body.price !== undefined && Number.isFinite(Number(body.price))) {
      updates.push(`price = $${idx++}`);
      values.push(Math.round(Number(body.price)));
    }
    if (typeof body.name_uz === "string" && body.name_uz.trim()) {
      updates.push(`name_uz = $${idx++}`);
      values.push(body.name_uz.trim());
    }

    if (updates.length === 0) {
      return NextResponse.json({ error: "Nothing to update" }, { status: 400 });
    }

    values.push(productId);
    const result = await pool.query(
      `UPDATE products SET ${updates.join(", ")} WHERE id = $${idx} RETURNING *`,
      values
    );

    if (result.rowCount === 0) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    return NextResponse.json({ product: result.rows[0] });
  } catch (err) {
    console.error("PATCH /api/products/[id] error:", err);
    return NextResponse.json({ error: "Database error" }, { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { effectiveUserId } = getRequestUser(req);
    if (!(await isDbAdmin(effectiveUserId))) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { id } = await context.params;
    const productId = Number(id);
    if (!Number.isFinite(productId)) {
      return NextResponse.json({ error: "Invalid ID" }, { status: 400 });
    }

    await ensureSchema();
    const pool = getPool();
    await pool.query(`DELETE FROM products WHERE id = $1`, [productId]);

    return NextResponse.json({ deleted: true });
  } catch (err) {
    console.error("DELETE /api/products/[id] error:", err);
    return NextResponse.json({ error: "Database error" }, { status: 500 });
  }
}
