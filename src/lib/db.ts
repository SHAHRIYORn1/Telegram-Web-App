import { Pool } from "pg";

const globalForDb = globalThis as unknown as {
  pgPool?: Pool;
  schemaReady?: Promise<void>;
};

export function getPool(): Pool {
  if (!globalForDb.pgPool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error("DATABASE_URL is not configured");
    }
    globalForDb.pgPool = new Pool({
      connectionString,
      ssl: { rejectUnauthorized: false },
      max: 5,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000,
    });
  }
  return globalForDb.pgPool;
}

const SEED_PRODUCTS = [
  {
    name_uz: "Yuz uchun namlovchi krem (namuna)",
    name_uz_cyrl: "Юз учун намловчи крем (намуна)",
    name_ru: "Увлажняющий крем для лица (пример)",
    description_uz: "Mahsulot nomi, narxi va rasmini admin paneldan o'zgartirasiz.",
    description_uz_cyrl: "Маҳсулот номи, нархи ва расмини админ панелдан ўзгартирасиз.",
    description_ru: "Название, цену и фото меняете в админ-панели.",
    price: 45000,
    weight: "200 ml",
    category: "skincare",
    image_url: "https://images.unsplash.com/photo-1556228720-195a672e8a03?auto=format&fit=crop&w=1200&q=80",
    is_available: true,
    is_featured: true,
  },
  {
    name_uz: "Mat pomada (namuna)",
    name_uz_cyrl: "Мат помада (намуна)",
    name_ru: "Матовая помада (пример)",
    description_uz: "Mahsulot tavsifini admin paneldan o'zgartiring.",
    description_uz_cyrl: "Маҳсулот тавсифини админ панелдан ўзгартиринг.",
    description_ru: "Измените описание товара в админ-панели.",
    price: 65000,
    weight: "50 g",
    category: "makeup",
    image_url: "https://images.unsplash.com/photo-1586495777744-4413f21062fa?auto=format&fit=crop&w=1200&q=80",
    is_available: true,
    is_featured: false,
  },
  {
    name_uz: "Ayollar atiri (namuna)",
    name_uz_cyrl: "Аёллар атири (намуна)",
    name_ru: "Женские духи (пример)",
    description_uz: "Mahsulot tavsifini admin paneldan o'zgartiring.",
    description_uz_cyrl: "Маҳсулот тавсифини админ панелдан ўзгартиринг.",
    description_ru: "Измените описание товара в админ-панели.",
    price: 180000,
    weight: "100 ml",
    category: "perfume",
    image_url: "https://images.unsplash.com/photo-1541643600914-78b084683601?auto=format&fit=crop&w=1200&q=80",
    is_available: true,
    is_featured: false,
  },
  {
    name_uz: "Soch uchun shampun (namuna)",
    name_uz_cyrl: "Соч учун шампун (намуна)",
    name_ru: "Шампунь для волос (пример)",
    description_uz: "Mahsulot tavsifini admin paneldan o'zgartiring.",
    description_uz_cyrl: "Маҳсулот тавсифини админ панелдан ўзгартиринг.",
    description_ru: "Измените описание товара в админ-панели.",
    price: 55000,
    weight: "400 ml",
    category: "hair",
    image_url: "https://images.unsplash.com/photo-1526947425960-945c6e72858f?auto=format&fit=crop&w=1200&q=80",
    is_available: true,
    is_featured: false,
  },
  {
    name_uz: "Tana losyoni (namuna)",
    name_uz_cyrl: "Тана лосьони (намуна)",
    name_ru: "Лосьон для тела (пример)",
    description_uz: "Namuna mahsulot. Admin paneldan o'zgartiring.",
    description_uz_cyrl: "Намуна маҳсулот. Админ панелдан ўзгартиринг.",
    description_ru: "Образец товара. Измените в панели администратора.",
    price: 70000,
    weight: "250 ml",
    category: "body",
    image_url: "https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?auto=format&fit=crop&w=1200&q=80",
    is_available: true,
    is_featured: false,
  },
];

async function initSchema() {
  const pool = getPool();

  await pool.query(`
    CREATE TABLE IF NOT EXISTS products (
      id SERIAL PRIMARY KEY,
      name_uz TEXT NOT NULL,
      name_uz_cyrl TEXT NOT NULL,
      name_ru TEXT NOT NULL,
      desc_uz TEXT DEFAULT '',
      desc_uz_cyrl TEXT DEFAULT '',
      desc_ru TEXT DEFAULT '',
      price INTEGER NOT NULL,
      weight TEXT DEFAULT '',
      category TEXT DEFAULT 'fiction',
      image_url TEXT NOT NULL,
      is_available BOOLEAN DEFAULT TRUE,
      is_featured BOOLEAN DEFAULT FALSE,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS orders (
      id SERIAL PRIMARY KEY,
      telegram_user_id BIGINT NOT NULL,
      telegram_username TEXT DEFAULT '',
      customer_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      address TEXT NOT NULL,
      comment TEXT DEFAULT '',
      payment_method TEXT NOT NULL CHECK (payment_method IN ('cash_on_delivery', 'prepayment')),
      status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'delivered', 'cancelled')),
      total_amount INTEGER NOT NULL,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id SERIAL PRIMARY KEY,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
      product_name TEXT NOT NULL,
      unit_price INTEGER NOT NULL,
      quantity INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS favorites (
      telegram_user_id BIGINT NOT NULL,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      PRIMARY KEY (telegram_user_id, product_id)
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS bot_users (
      telegram_user_id BIGINT PRIMARY KEY,
      first_name TEXT DEFAULT '',
      username TEXT DEFAULT '',
      lang TEXT DEFAULT '',
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS admins (
      telegram_user_id BIGINT PRIMARY KEY,
      role TEXT NOT NULL DEFAULT 'sub' CHECK (role IN ('super', 'sub')),
      added_by BIGINT,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS muted_users (
      telegram_user_id BIGINT PRIMARY KEY,
      reason TEXT DEFAULT '',
      muted_until TIMESTAMPTZ NOT NULL,
      created_by BIGINT,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_orders_status_created ON orders(status, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_orders_user_created ON orders(telegram_user_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);
    CREATE INDEX IF NOT EXISTS idx_order_items_product ON order_items(product_id);
    CREATE INDEX IF NOT EXISTS idx_muted_users_until ON muted_users(muted_until);
  `);

  await pool.query(`
    INSERT INTO settings (key, value) VALUES
      ('prepayment_card', '8600 0000 0000 0000'),
      ('prepayment_holder', 'Kosmetika')
    ON CONFLICT (key) DO NOTHING;
  `);

  // Owner from env is always the super admin
  const superIds = (process.env.ADMIN_TELEGRAM_IDS || "")
    .split(",")
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isFinite(n) && n > 0);
  for (const id of superIds) {
    await pool.query(
      `INSERT INTO admins (telegram_user_id, role, added_by)
       VALUES ($1, 'super', $1)
       ON CONFLICT (telegram_user_id) DO UPDATE SET role = 'super'`,
      [id]
    );
  }

  const countRes = await pool.query<{ count: string }>(
    `SELECT COUNT(*)::text AS count FROM products`
  );
  if (parseInt(countRes.rows[0]?.count || "0", 10) === 0) {
    for (const p of SEED_PRODUCTS) {
      await pool.query(
        `INSERT INTO products (name_uz, name_uz_cyrl, name_ru, desc_uz, desc_uz_cyrl, desc_ru, price, weight, category, image_url, is_featured)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
        [
          p.name_uz,
          p.name_uz_cyrl,
          p.name_ru,
          p.description_uz,
          p.description_uz_cyrl,
          p.description_ru,
          p.price,
          p.weight,
          p.category,
          p.image_url,
          p.is_featured,
        ]
      );
    }
  }
}

export async function ensureSchema(): Promise<void> {
  if (!globalForDb.schemaReady) {
    globalForDb.schemaReady = initSchema().catch((err) => {
      globalForDb.schemaReady = undefined;
      throw err;
    });
  }
  return globalForDb.schemaReady;
}
