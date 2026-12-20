import { NextResponse } from "next/server";
import { ensureSchema, getPool } from "@/lib/db";
import { getRequestUser } from "@/lib/telegram";
import { isAdmin as isDbAdmin } from "@/lib/admins";

export async function GET(req: Request) {
  try {
    await ensureSchema();
    const pool = getPool();
    const url = new URL(req.url);
    const includeAll = url.searchParams.get("all") === "1" && (await isDbAdmin(getRequestUser(req).effectiveUserId));

    const result = await pool.query(
      includeAll
        ? `SELECT * FROM products ORDER BY is_featured DESC, id DESC`
        : `SELECT * FROM products WHERE is_available = TRUE ORDER BY is_featured DESC, id DESC`
    );

    return NextResponse.json({ products: result.rows });
  } catch (err) {
    console.error("GET /api/products error:", err);
    return NextResponse.json({ error: "Database error" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const { effectiveUserId } = getRequestUser(req);
    if (!(await isDbAdmin(effectiveUserId))) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    await ensureSchema();
    const body = await req.json();

    const nameUz = String(body.name_uz || "").trim();
    const nameCyrl = String(body.name_uz_cyrl || nameUz).trim();
    const nameRu = String(body.name_ru || nameUz).trim();
    const descUz = String(body.desc_uz || "").trim();
    const descCyrl = String(body.desc_uz_cyrl || descUz).trim();
    const descRu = String(body.desc_ru || descUz).trim();
    const price = Number(body.price);
    const weight = String(body.weight || "1 kg").trim();
    const category = String(body.category || "classic").trim();
    const imageUrl =
      String(body.image_url || "").trim() ||
      "https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=900&q=80";
    const isFeatured = Boolean(body.is_featured);

    if (!nameUz || !Number.isFinite(price) || price <= 0) {
      return NextResponse.json({ error: "Invalid product data" }, { status: 400 });
    }

    const pool = getPool();
    const result = await pool.query(
      `INSERT INTO products (name_uz, name_uz_cyrl, name_ru, desc_uz, desc_uz_cyrl, desc_ru, price, weight, category, image_url, is_featured)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       RETURNING *`,
      [nameUz, nameCyrl, nameRu, descUz, descCyrl, descRu, Math.round(price), weight, category, imageUrl, isFeatured]
    );

    return NextResponse.json({ product: result.rows[0] }, { status: 201 });
  } catch (err) {
    console.error("POST /api/products error:", err);
    return NextResponse.json({ error: "Failed to create product" }, { status: 500 });
  }
}
