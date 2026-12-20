import crypto from "crypto";
import { ensureSchema, getPool } from "./db";

export interface TelegramUser {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
  language_code?: string;
}

export function getAdminIds(): number[] {
  const raw = process.env.ADMIN_TELEGRAM_IDS || "";
  return raw
    .split(",")
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isFinite(n) && n > 0);
}

export function isAdminUser(userId?: number | null): boolean {
  if (!userId) return false;
  return getAdminIds().includes(Number(userId));
}

/**
 * Verifies Telegram WebApp initData using HMAC-SHA256.
 * Returns parsed TelegramUser if valid, or null if invalid/missing.
 */
export function verifyTelegramInitData(initData: string | null | undefined): TelegramUser | null {
  if (!initData || !initData.trim()) return null;
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  if (!botToken) return null;

  try {
    const params = new URLSearchParams(initData);
    const hash = params.get("hash");
    if (!hash) return null;

    params.delete("hash");
    const dataCheckString = Array.from(params.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${k}=${v}`)
      .join("\n");

    const secretKey = crypto
      .createHmac("sha256", "WebAppData")
      .update(botToken)
      .digest();

    const calculatedHash = crypto
      .createHmac("sha256", secretKey)
      .update(dataCheckString)
      .digest("hex");

    if (calculatedHash !== hash) {
      return null;
    }

    const userRaw = params.get("user");
    if (!userRaw) return null;
    const parsed = JSON.parse(userRaw) as TelegramUser;
    if (!parsed?.id) return null;
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Extracts verified Telegram user from Request headers (`x-telegram-init-data`).
 * Falls back to guest ID only if explicitly passed via `x-guest-id` for non-admin browser browsing.
 */
export function getRequestUser(req: Request): {
  user: TelegramUser | null;
  isAdmin: boolean;
  effectiveUserId: number;
} {
  const initData = req.headers.get("x-telegram-init-data");
  const verifiedUser = verifyTelegramInitData(initData);

  if (verifiedUser) {
    return {
      user: verifiedUser,
      isAdmin: isAdminUser(verifiedUser.id),
      effectiveUserId: verifiedUser.id,
    };
  }

  // Browser preview fallback (never grants admin).
  // Negative IDs keep guests in a separate namespace so they can never collide
  // with a real Telegram user ID or any admin record.
  const guestHeader = req.headers.get("x-guest-id");
  const guestId = guestHeader ? Number(guestHeader) : 0;
  return {
    user: null,
    isAdmin: false,
    effectiveUserId:
      Number.isFinite(guestId) && guestId > 0
        ? -Math.abs(Math.trunc(guestId))
        : -999000111,
  };
}

export async function sendTelegramMessage(
  chatId: number | string,
  text: string
): Promise<boolean> {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  if (!botToken) return false;

  try {
    const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: "HTML",
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function notifyAdminsNewOrder(order: {
  id: number;
  customer_name: string;
  telegram_username: string;
  telegram_user_id: number;
  phone: string;
  address: string;
  comment: string;
  payment_method: string;
  total_amount: number;
  items: { product_name: string; quantity: number; unit_price: number }[];
}): Promise<void> {
  let adminIds = getAdminIds();
  try {
    await ensureSchema();
    const r = await getPool().query<{ telegram_user_id: string }>(
      `SELECT telegram_user_id FROM admins`
    );
    adminIds = Array.from(
      new Set([...adminIds, ...r.rows.map((x) => Number(x.telegram_user_id))])
    ).filter((n) => Number.isFinite(n) && n > 0);
  } catch {}
  if (adminIds.length === 0) return;

  const paymentLabel =
    order.payment_method === "prepayment"
      ? "💳 Oldindan to'lov (Karta)"
      : "💵 Yetib borganda to'lov";

  const itemsText = order.items
    .map(
      (i) =>
        `  • ${escapeHtml(i.product_name)} × ${i.quantity} = ${(
          i.unit_price * i.quantity
        ).toLocaleString("ru-RU")} so'm`
    )
    .join("\n");

  const usernameLine = order.telegram_username
    ? `@${escapeHtml(order.telegram_username)}`
    : `ID: <code>${order.telegram_user_id}</code>`;

  const message = [
    `📚 <b>YANGI BUYURTMA #${order.id}</b> — TaskinKitob`,
    ``,
    `👤 <b>Mijoz:</b> ${escapeHtml(order.customer_name)} (${usernameLine})`,
    `📞 <b>Telefon:</b> ${escapeHtml(order.phone)}`,
    `📍 <b>Manzil:</b> ${escapeHtml(order.address)}`,
    order.comment ? `💬 <b>Izoh:</b> ${escapeHtml(order.comment)}` : null,
    ``,
    `🎂 <b>Buyurtma tarkibi:</b>`,
    itemsText,
    ``,
    `💰 <b>Jami summa:</b> <b>${order.total_amount.toLocaleString("ru-RU")} so'm</b>`,
    `💳 <b>To'lov turi:</b> ${paymentLabel}`,
  ]
    .filter((line) => line !== null)
    .join("\n");

  await Promise.all(adminIds.map((id) => sendTelegramMessage(id, message)));
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}
