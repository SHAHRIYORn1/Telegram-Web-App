import { NextResponse } from "next/server";
import { ensureSchema, getPool } from "@/lib/db";
import { getRequestUser } from "@/lib/telegram";
import { isAdmin as isDbAdmin } from "@/lib/admins";

export async function GET(req: Request) {
  try {
    const { effectiveUserId } = getRequestUser(req);
    if (!(await isDbAdmin(effectiveUserId))) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    await ensureSchema();
    const url = new URL(req.url);
    const period = url.searchParams.get("period") || "month";

    let dateCondition = "";
    const params: any[] = [];
    if (period === "week") {
      dateCondition = "AND o.created_at >= NOW() - INTERVAL '7 days'";
    } else if (period === "month") {
      dateCondition = "AND o.created_at >= NOW() - INTERVAL '30 days'";
    }

    const pool = getPool();

    // Single pass aggregation for speed
    const salesRes = await pool.query<{
      id: number;
      name_uz: string;
      name_uz_cyrl: string;
      name_ru: string;
      price: number;
      image_url: string;
      sold_qty: string;
      revenue: string;
    }>(`
      WITH sales AS (
        SELECT oi.product_id,
               SUM(oi.quantity)::int AS sold_qty,
               SUM(oi.unit_price * oi.quantity)::int AS revenue
        FROM order_items oi
        JOIN orders o ON o.id = oi.order_id
        WHERE o.status != 'cancelled' ${dateCondition}
        GROUP BY oi.product_id
      )
      SELECT p.id, p.name_uz, p.name_uz_cyrl, p.name_ru, p.price, p.image_url,
             COALESCE(s.sold_qty, 0)::text AS sold_qty,
             COALESCE(s.revenue, 0)::text AS revenue
      FROM products p
      LEFT JOIN sales s ON s.product_id = p.id
      ORDER BY COALESCE(s.sold_qty, 0) DESC, p.id ASC
    `);

    const products = salesRes.rows.map((r) => ({
      ...r,
      sold_qty: parseInt(r.sold_qty, 10) || 0,
      revenue: parseInt(r.revenue, 10) || 0,
    }));

    const topSelling = products.filter((p) => p.sold_qty > 0).slice(0, 8);
    const notSelling = products.filter((p) => p.sold_qty === 0);

    const summary = products.reduce(
      (acc, p) => {
        acc.totalCakes += p.sold_qty;
        acc.totalRevenue += p.revenue;
        return acc;
      },
      { totalOrders: 0, totalRevenue: 0, totalCakes: 0 }
    );

    // count orders separately (fast)
    const countRes = await pool.query<{ total_orders: string }>(`
      SELECT COUNT(*)::text AS total_orders
      FROM orders o
      WHERE o.status != 'cancelled' ${dateCondition}
    `);
    summary.totalOrders = parseInt(countRes.rows[0]?.total_orders || "0", 10) || 0;

    // Bot audience stats (independent of the selected sales period)
    const usersRes = await pool.query<{
      total_users: string;
      new_today: string;
      active_today: string;
      active_week: string;
      lang_uz: string;
      lang_cyrl: string;
      lang_ru: string;
    }>(`
      SELECT
        COUNT(*)::text AS total_users,
        COUNT(*) FILTER (WHERE created_at >= CURRENT_DATE)::text AS new_today,
        COUNT(*) FILTER (WHERE updated_at >= CURRENT_DATE)::text AS active_today,
        COUNT(*) FILTER (WHERE updated_at >= NOW() - INTERVAL '7 days')::text AS active_week,
        COUNT(*) FILTER (WHERE lang = 'uz')::text AS lang_uz,
        COUNT(*) FILTER (WHERE lang = 'uz_cyrl')::text AS lang_cyrl,
        COUNT(*) FILTER (WHERE lang = 'ru')::text AS lang_ru
      FROM bot_users
    `);
    const u = usersRes.rows[0] || ({} as any);
    const botUsers = {
      totalUsers: parseInt(u.total_users || "0", 10) || 0,
      newToday: parseInt(u.new_today || "0", 10) || 0,
      activeToday: parseInt(u.active_today || "0", 10) || 0,
      activeWeek: parseInt(u.active_week || "0", 10) || 0,
      langUz: parseInt(u.lang_uz || "0", 10) || 0,
      langCyrl: parseInt(u.lang_cyrl || "0", 10) || 0,
      langRu: parseInt(u.lang_ru || "0", 10) || 0,
    };

    return NextResponse.json({
      period,
      summary,
      topSelling,
      notSelling,
      botUsers,
    });
  } catch (err) {
    console.error("GET /api/analytics error:", err);
    return NextResponse.json({ error: "Database error" }, { status: 500 });
  }
}
