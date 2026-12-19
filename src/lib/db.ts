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
    name_uz: "Medovik Klassik",
    name_uz_cyrl: "Медовик Классик",
    name_ru: "Медовик Классический",
    desc_uz: "Tabiiy asal, yupqa pishirilgan qatlamlar va mayin smetana-qaymoqli krem.",
    desc_uz_cyrl: "Табиий асал, юпқа пиширилган қатламлар ва майин сметана-қаймоқли крем.",
    desc_ru: "Натуральный мёд, тонкие коржи и нежный сметанный крем.",
    price: 185000,
    weight: "1.2 kg",
    category: "classic",
    image_url:
      "https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=900&q=80",
    is_featured: true,
  },
  {
    name_uz: "Belgiya Shokoladi",
    name_uz_cyrl: "Белгия Шоколади",
    name_ru: "Бельгийский шоколад",
    desc_uz: "Qora shokoladli biskvit, ganash va mayin shokolad mussidan tayyorlangan.",
    desc_uz_cyrl: "Қора шоколадли бисквит, ганаш ва майин шоколад муссидан тайёрланган.",
    desc_ru: "Тёмный шоколадный бисквит, ганаш и нежный шоколадный мусс.",
    price: 220000,
    weight: "1.3 kg",
    category: "chocolate",
    image_url:
      "https://images.unsplash.com/photo-1606313564200-e75d5e30476c?auto=format&fit=crop&w=900&q=80",
    is_featured: true,
  },
  {
    name_uz: "Qulupnayli Red Velvet",
    name_uz_cyrl: "Қулупнайли Red Velvet",
    name_ru: "Клубничный Красный бархат",
    desc_uz: "Baxmal biskvit, pishloqli krem (cream cheese) va yangi qulupnay.",
    desc_uz_cyrl: "Бахмал бисквит, пишлоқли крем (cream cheese) ва янги қулупнай.",
    desc_ru: "Бархатный бисквит, сливочный крем-чиз и свежая клубника.",
    price: 210000,
    weight: "1.2 kg",
    category: "fruit",
    image_url:
      "https://images.unsplash.com/photo-1586788680434-30d324b2d46f?auto=format&fit=crop&w=900&q=80",
    is_featured: true,
  },
  {
    name_uz: "Napoleon Qaymoqli",
    name_uz_cyrl: "Наполеон Қаймоқли",
    name_ru: "Наполеон сливочный",
    desc_uz: "Qarsildoq qatlama xamir va vanilli qaymoqli plombir krem.",
    desc_uz_cyrl: "Қарсилдоқ қатлама хамир ва ванилли қаймоқли пломбир крем.",
    desc_ru: "Хрустящее слоёное тесто и нежный ванильный пломбирный крем.",
    price: 195000,
    weight: "1.4 kg",
    category: "classic",
    image_url:
      "https://images.unsplash.com/photo-1464349095431-e9a21285b5f3?auto=format&fit=crop&w=900&q=80",
    is_featured: false,
  },
  {
    name_uz: "Bento Mini Vanil-Malina",
    name_uz_cyrl: "Бенто Мини Ваниль-Малина",
    name_ru: "Бенто мини Ваниль-Малина",
    desc_uz: "2-3 kishilik ixcham sovg'abop tort, malina konfiti va yengil krem.",
    desc_uz_cyrl: "2-3 кишилик ихчам совғабоп торт, малина конфити ва енгил крем.",
    desc_ru: "Компактный торт на 2-3 персоны с малиновым конфитюром и лёгким кремом.",
    price: 95000,
    weight: "0.5 kg",
    category: "bento",
    image_url:
      "https://images.unsplash.com/photo-1565958011703-44f9829ba187?auto=format&fit=crop&w=900&q=80",
    is_featured: false,
  },
  {
    name_uz: "Olaja Qirollik To'y Torti",
    name_uz_cyrl: "Олажа Қироллик Тўй Торти",
    name_ru: "Королевский свадебный торт Olaja",
    desc_uz: "Maxsus tadbirlar va to'ylar uchun 2 qavatli, pistali va mevali hashamatli tort.",
    desc_uz_cyrl: "Махсус тадбирлар ва тўйлар учун 2 қаватли, пистали ва мевали ҳашаматли торт.",
    desc_ru: "Роскошный двухъярусный торт с фисташкой и фруктами для особых событий.",
    price: 450000,
    weight: "3.0 kg",
    category: "special",
    image_url:
      "https://images.unsplash.com/photo-1535254973040-607b474cb50d?auto=format&fit=crop&w=900&q=80",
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
      weight TEXT DEFAULT '1 kg',
      category TEXT DEFAULT 'classic',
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
      status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'preparing', 'delivering', 'delivered', 'cancelled')),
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

    CREATE INDEX IF NOT EXISTS idx_orders_status_created ON orders(status, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_orders_user_created ON orders(telegram_user_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);
    CREATE INDEX IF NOT EXISTS idx_order_items_product ON order_items(product_id);
  `);

  await pool.query(`
    INSERT INTO settings (key, value) VALUES
      ('prepayment_card', '8600 0000 0000 0000'),
      ('prepayment_holder', 'Olaja To''rt Markazi')
    ON CONFLICT (key) DO NOTHING;
  `);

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
          p.desc_uz,
          p.desc_uz_cyrl,
          p.desc_ru,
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
