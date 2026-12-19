import { NextResponse } from "next/server";
import { ensureSchema, getPool } from "@/lib/db";
import { getRequestUser } from "@/lib/telegram";

export async function GET(req: Request) {
  try {
    const { isAdmin } = getRequestUser(req);
    if (!isAdmin) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    await ensureSchema();
    const url = new URL(req.url);
    const period = url.searchParams.get("period") || "month";

    let dateCondition = "";
    if (period === "week") {
      dateCondition = "AND o.created_at >= NOW() - INTERVAL '7 days'";
    } else if (period === "month") {
      dateCondition = "AND o.created_at >= NOW() - INTERVAL '30 days'";
    }

    const pool = getPool();

    const summaryRes = await pool.query<{
      total_orders: string;
      total_revenue: string;
      total_cakes: string;
    }>(`
      SELECT
        COUNT(DISTINCT o.id)::text AS total_orders,
        COALESCE(SUM(oi.unit_price * oi.quantity), 0)::text AS total_revenue,
        COALESCE(SUM(oi.quantity), 0)::text AS total_cakes
      FROM orders o
      LEFT JOIN order_items oi ON oi.order_id = o.id
      WHERE o.status != 'cancelled' ${dateCondition}
    `);

    const productSalesRes = await pool.query<{
      id: number;
      name_uz: string;
      name_uz_cyrl: string;
      name_ru: string;
      price: number;
      image_url: string;
      sold_qty: string;
      revenue: string;
    }>(`
      SELECT
        p.id,
        p.name_uz,
        p.name_uz_cyrl,
        p.name_ru,
        p.price,
        p.image_url,
        COALESCE(SUM(CASE WHEN o.id IS NOT NULL THEN oi.quantity ELSE 0 END), 0)::text AS sold_qty,
        COALESCE(SUM(CASE WHEN o.id IS NOT NULL THEN oi.unit_price * oi.quantity ELSE 0 END), 0)::text AS revenue
      FROM products p
      LEFT JOIN order_items oi ON oi.product_id = p.id
      LEFT JOIN orders o ON o.id = oi.order_id AND o.status != 'cancelled' ${dateCondition}
      GROUP BY p.id
      ORDER BY sold_qty::int DESC, p.id ASC
    `);

    const products = productSalesRes.rows.map((r) => ({
      ...r,
      sold_qty: parseInt(r.sold_qty, 10),
      revenue: parseInt(r.revenue, 10),
    }));

    const topSelling = products.filter((p) => p.sold_qty > 0).slice(0, 6);
    const notSelling = products.filter((p) => p.sold_qty === 0);

    const s = summaryRes.rows[0];
    return NextResponse.json({
      period,
      summary: {
        totalOrders: parseInt(s?.total_orders || "0", 10),
        totalRevenue: parseInt(s?.total_revenue || "0", 10),
        totalCakes: parseInt(s?.total_cakes || "0", 10),
      },
      topSelling,
      notSelling,
    });
  } catch (err) {
    console.error("GET /api/analytics error:", err);
    return NextResponse.json({ error: "Database error" }, { status: 500 });
  }
}
