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
    name_uz: "O'tkan kunlar",
    name_uz_cyrl: "Ўткан кунлар",
    name_ru: "Минувшие дни",
    desc_uz: "Abdulla Qodiriyning o'lmas romani — O'zbekistonning eng sevimli klassik asari.",
    desc_uz_cyrl: "Абдулла Қодирийнинг ўлмас романи — Ўзбекистоннинг энг севимли классик асари.",
    desc_ru: "Бессмертный роман Абдуллы Кадыри — классика узбекской литературы.",
    price: 65000,
    weight: "384 bet",
    category: "fiction",
    image_url:
      "https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&w=900&q=80",
    is_featured: true,
  },
  {
    name_uz: "Shaytanat",
    name_uz_cyrl: "Шайтанат",
    name_ru: "Шайтанат",
    desc_uz: "Tohir Malikning mashhur asari — jinoyat, adolat va inson taqdiri haqida.",
    desc_uz_cyrl: "Тоҳир Маликнинг машҳур асари — жиноят, адолат ва инсон тақдири ҳақида.",
    desc_ru: "Известный роман Тахира Малика о преступлении, справедливости и судьбе человека.",
    price: 89000,
    weight: "512 bet",
    category: "fiction",
    image_url:
      "https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&w=900&q=80",
    is_featured: true,
  },
  {
    name_uz: "Boy ota, kambag'al ota",
    name_uz_cyrl: "Бой ота, камбағал ота",
    name_ru: "Богатый папа, бедный папа",
    desc_uz: "Moliyaviy savodxonlik va to'g'ri investitsiya qilish haqida dunyoga mashhur qo'llanma.",
    desc_uz_cyrl: "Молиявий саводхонлик ва тўғри инвестиция қилиш ҳақида дунёга машҳур қўлланма.",
    desc_ru: "Мировой бестселлер о финансовой грамотности и правильных инвестициях.",
    price: 69000,
    weight: "336 bet",
    category: "business",
    image_url:
      "https://images.unsplash.com/photo-1495446815901-a7297e633e8d?auto=format&fit=crop&w=900&q=80",
    is_featured: true,
  },
  {
    name_uz: "Atomic Habits",
    name_uz_cyrl: "Атом одатлар",
    name_ru: "Атомные привычки",
    desc_uz: "Kichik odatlar orqali katta natijalarga erishish haqida amaliy qo'llanma.",
    desc_uz_cyrl: "Кичик одатлар орқали катта натижаларга эришиш ҳақида амалий қўлланма.",
    desc_ru: "Практическое руководство о том, как маленькие привычки приводят к большим результатам.",
    price: 79000,
    weight: "320 bet",
    category: "psychology",
    image_url:
      "https://images.unsplash.com/photo-1532012197267-da84d127e765?auto=format&fit=crop&w=900&q=80",
    is_featured: false,
  },
  {
    name_uz: "Kichkina shahzoda",
    name_uz_cyrl: "Кичкина шаҳзода",
    name_ru: "Маленький принц",
    desc_uz: "Katta va kichiklar uchun sehrli ertak — qalbni iliq tutadigan dono hikoya.",
    desc_uz_cyrl: "Катта ва кичиклар учун сеҳрли эртак — қалбни илиқ тутадиган доно ҳикоя.",
    desc_ru: "Волшебная сказка для детей и взрослых о самом важном.",
    price: 45000,
    weight: "96 bet",
    category: "children",
    image_url:
      "https://images.unsplash.com/photo-1519682337058-a94d519337bc?auto=format&fit=crop&w=900&q=80",
    is_featured: false,
  },
  {
    name_uz: "Matematika. To'liq qo'llanma",
    name_uz_cyrl: "Математика. Тўлиқ қўлланма",
    name_ru: "Математика. Полное пособие",
    desc_uz: "Maktab o'quvchilari uchun matematikadan tushunarli nazariya va misollar to'plami.",
    desc_uz_cyrl: "Мактаб ўқувчилари учун математикадан тушунарли назария ва мисоллар тўплами.",
    desc_ru: "Понятная теория и сборник примеров по математике для школьников.",
    price: 55000,
    weight: "240 bet",
    category: "textbook",
    image_url:
      "https://images.unsplash.com/photo-1524995997946-a1c2e315a42f?auto=format&fit=crop&w=900&q=80",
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
      weight TEXT DEFAULT '320 bet',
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
      ('prepayment_holder', 'TaskinKitob')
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
