import { NextResponse } from "next/server";
import { ensureSchema, getPool } from "@/lib/db";
import { containsBadWord } from "@/lib/badWords";
import { getMuteInfo, muteUser } from "@/lib/moderation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Lang = "uz" | "uz_cyrl" | "ru";

const APP_URL = process.env.APP_URL || "https://taskinkitob.vercel.app";
const RAW_BASE = process.env.NEXT_PUBLIC_APP_URL || APP_URL;
const LOGO_URL = `${APP_URL}/taskinkitob-logo.png`;

const I18N: Record<Lang, any> = {
  uz: {
    chooseLang: "Tilni tanlang / Выберите язык / Тилни танланг:",
    hello: "Assalomu alaykum, {name}! 👋",
    welcome:
      "📚 <b>TaskinKitob</b>ga xush kelibsiz!\n\nBu yerda siz tanlangan kitoblarni ko'rishingiz va bir necha bosishda buyurtma berishingiz mumkin.\n\nQuyidagi tugmani bosib mini ilovani oching 👇",
    openApp: "📚 Mini ilovani ochish",
    changeLang: "🌐 Tilni o'zgartirish",
    langHint: "Tilni o'zgartirish uchun /lang yuboring.",
    langSet: "Til tanlandi: O'zbekcha ✅",
    muted: "❌ Siz o'zaro muomaladagi qoidabuzarlik tufayli botdan 5 kunga cheklangindi. Cheklov tugagandan so'ng yana /start bosing.",
    badWordHit: "❌ Iltimos, odobli so'zlar bilan yozing. Bu xabar qoidabuzarlik sifatida qayd etildi.",
  },
  uz_cyrl: {
    chooseLang: "Тилни танланг / Tilni tanlang / Выберите язык:",
    hello: "Ассалому алайкум, {name}! 👋",
    welcome:
      "📚 <b>TaskinKitob</b>га хуш келибсиз!\n\nБу ерда сиз танланган китобларни кўришингиз ва бир неча босишда буюртма беришингиз мумкин.\n\nҚуйидаги тугмани босиб мини иловани очинг 👇",
    openApp: "📚 Мини иловани очиш",
    changeLang: "🌐 Тилни ўзгартириш",
    langHint: "Тилни ўзгартириш учун /lang юборинг.",
    langSet: "Тил танланди: Ўзбекча (кирill) ✅",
    muted: "❌ Қоидабузарлик сабабли сиз ботдан 5 кунга чекландингиз. Чеклав охирида яна /start босинг.",
    badWordHit: "❌ Илтимос, одобли сўзлар билан ёзинг. Бу хабар қоидабузарлик сифатида қайд этилди.",
  },
  ru: {
    chooseLang: "Выберите язык / Tilni tanlang / Тилни танланг:",
    hello: "Здравствуйте, {name}! 👋",
    welcome:
      "📚 Добро пожаловать в <b>TaskinKitob</b>!\n\nЗдесь вы можете посмотреть избранные книги и оформить заказ в несколько кликов.\n\nНажмите кнопку ниже, чтобы открыть мини-приложение 👇",
    openApp: "📚 Открыть мини-приложение",
    changeLang: "🌐 Изменить язык",
    langHint: "Чтобы сменить язык, отправьте /lang.",
    langSet: "Язык выбран: Русский ✅",
    muted: "❌ Вы временно заблокированы в боте на 5 дней за нарушение правил. После окончания срока нажмите /start.",
    badWordHit: "❌ Пожалуйста, используйте вежливые слова. Это сообщение зафиксировано как нарушение.",
  },
};

function getText(lang: Lang) {
  return I18N[lang] || I18N.uz;
}

async function tg(method: string, payload: any) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) throw new Error("TELEGRAM_BOT_TOKEN missing");
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    console.error("Telegram API error", method, data);
  }
  return data;
}

async function getUserLang(telegramId: number): Promise<Lang | null> {
  await ensureSchema();
  const pool = getPool();
  const r = await pool.query(`SELECT lang FROM bot_users WHERE telegram_user_id = $1 LIMIT 1`, [telegramId]);
  const lang = r.rows[0]?.lang as Lang | undefined;
  if (lang && ["uz", "uz_cyrl", "ru"].includes(lang)) return lang;
  return null;
}

async function upsertUser(telegramId: number, firstName: string, username: string, lang?: Lang) {
  await ensureSchema();
  const pool = getPool();
  if (lang) {
    await pool.query(
      `INSERT INTO bot_users (telegram_user_id, first_name, username, lang, updated_at)
       VALUES ($1,$2,$3,$4,NOW())
       ON CONFLICT (telegram_user_id)
       DO UPDATE SET first_name=EXCLUDED.first_name, username=EXCLUDED.username, lang=EXCLUDED.lang, updated_at=NOW()`,
      [telegramId, firstName, username, lang]
    );
  } else {
    await pool.query(
      `INSERT INTO bot_users (telegram_user_id, first_name, username, updated_at)
       VALUES ($1,$2,$3,NOW())
       ON CONFLICT (telegram_user_id)
       DO UPDATE SET first_name=EXCLUDED.first_name, username=EXCLUDED.username, updated_at=NOW()`,
      [telegramId, firstName, username]
    );
  }
}

function langKeyboard() {
  return {
    inline_keyboard: [
      [
        { text: "🇺🇿 O'zbekcha", callback_data: "lang:uz" },
        { text: "🇺🇿 Ўзбекча", callback_data: "lang:uz_cyrl" },
      ],
      [{ text: "🇷🇺 Русский", callback_data: "lang:ru" }],
    ],
  };
}

function appKeyboard(lang: Lang) {
  const t = getText(lang);
  const url = `${RAW_BASE}?startapp=lang_${lang}`;
  return {
    inline_keyboard: [[{ text: t.openApp, web_app: { url } }]],
  };
}

async function sendWelcome(chatId: number, firstName: string, lang: Lang) {
  const t = getText(lang);
  const caption = `${t.hello.replace("{name}", escapeHtml(firstName || "do'stim"))}\n\n${t.welcome}\n\n<i>${t.langHint}</i>`;
  // Try send photo with caption; fallback to message
  const photoRes = await tg("sendPhoto", {
    chat_id: chatId,
    photo: LOGO_URL,
    caption,
    parse_mode: "HTML",
    reply_markup: appKeyboard(lang),
  });
  if (!photoRes?.ok) {
    await tg("sendMessage", {
      chat_id: chatId,
      text: caption,
      parse_mode: "HTML",
      reply_markup: appKeyboard(lang),
    });
  }
}

function escapeHtml(str: string) {
  return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

async function sendMutedNotice(chatId: number, lang: Lang) {
  await tg("sendMessage", {
    chat_id: chatId,
    text: getText(lang).muted,
    parse_mode: "HTML",
  });
}

async function askLanguage(chatId: number) {
  const caption = "📚 <b>TaskinKitob</b>\n\n🇺🇿🇷🇺\n<b>Tilni tanlang / Выберите язык / Тилни танланг</b>";
  const photoRes = await tg("sendPhoto", {
    chat_id: chatId,
    photo: LOGO_URL,
    caption,
    parse_mode: "HTML",
    reply_markup: langKeyboard(),
  });
  if (!photoRes?.ok) {
    await tg("sendMessage", {
      chat_id: chatId,
      text: caption,
      parse_mode: "HTML",
      reply_markup: langKeyboard(),
    });
  }
}

export async function POST(req: Request) {
  try {
    const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
    if (secret) {
      const got = req.headers.get("x-telegram-bot-api-secret-token");
      if (got !== secret) {
        return NextResponse.json({ ok: false }, { status: 401 });
      }
    }

    const update = await req.json();

    // Handle callback queries (language selection)
    if (update.callback_query) {
      const cq = update.callback_query;
      const data = String(cq.data || "");
      const from = cq.from || {};
      const chatId = cq.message?.chat?.id;
      const telegramId = Number(from.id);
      const firstName = String(from.first_name || "");
      const username = String(from.username || "");

      const mute = await getMuteInfo(telegramId);
      if (mute.muted) {
        const lang = (await getUserLang(telegramId)) || "uz";
        await tg("answerCallbackQuery", {
          callback_query_id: cq.id,
          text: getText(lang).muted,
        });
        return NextResponse.json({ ok: true });
      }

      if (data.startsWith("lang:") && chatId) {
        const value = data.split(":")[1];
        if (value === "change") {
          await tg("answerCallbackQuery", { callback_query_id: cq.id });
          await askLanguage(chatId);
          return NextResponse.json({ ok: true });
        }
        if (["uz", "uz_cyrl", "ru"].includes(value)) {
          const lang = value as Lang;
          await upsertUser(telegramId, firstName, username, lang);
          const t = getText(lang);
          await tg("answerCallbackQuery", { callback_query_id: cq.id, text: t.langSet });
          // Edit the language message to reduce clutter
          try {
            await tg("editMessageReplyMarkup", {
              chat_id: chatId,
              message_id: cq.message.message_id,
              reply_markup: { inline_keyboard: [] },
            });
          } catch {}
          await sendWelcome(chatId, firstName, lang);
          return NextResponse.json({ ok: true });
        }
      }

      await tg("answerCallbackQuery", { callback_query_id: cq.id });
      return NextResponse.json({ ok: true });
    }

    const message = update.message || update.edited_message;
    if (!message) return NextResponse.json({ ok: true });

    const chatId = message.chat?.id;
    const from = message.from || {};
    const telegramId = Number(from.id);
    const firstName = String(from.first_name || "");
    const username = String(from.username || "");
    const text = String(message.text || "").trim();

    if (!chatId || !telegramId) return NextResponse.json({ ok: true });

    await upsertUser(telegramId, firstName, username);

    // Profanity in any bot message = automatic 5-day mute.
    const bad = containsBadWord(text);
    if (bad) {
      await muteUser(telegramId, `bot message: ${bad}`);
      const lang = (await getUserLang(telegramId)) || "uz";
      await tg("sendMessage", {
        chat_id: chatId,
        text: `${getText(lang).badWordHit}\n\n${getText(lang).muted}`,
        parse_mode: "HTML",
      });
      return NextResponse.json({ ok: true });
    }

    const mute = await getMuteInfo(telegramId);
    if (mute.muted) {
      const lang = (await getUserLang(telegramId)) || "uz";
      await sendMutedNotice(chatId, lang);
      return NextResponse.json({ ok: true });
    }

    if (text.startsWith("/start")) {
      const lang = await getUserLang(telegramId);
      if (!lang) {
        await askLanguage(chatId);
        return NextResponse.json({ ok: true });
      }
      await sendWelcome(chatId, firstName, lang);
      return NextResponse.json({ ok: true });
    }

    if (text.startsWith("/lang")) {
      await askLanguage(chatId);
      return NextResponse.json({ ok: true });
    }

    // Default: gentle prompt to open app (in user's lang if known)
    const lang = (await getUserLang(telegramId)) || "uz";
    const t = getText(lang);
    await tg("sendMessage", {
      chat_id: chatId,
      text: t.welcome,
      parse_mode: "HTML",
      reply_markup: appKeyboard(lang),
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("telegram webhook error", err);
    // Return 200 to avoid Telegram retry storms; log error server-side
    return NextResponse.json({ ok: true });
  }
}

export async function GET() {
  return NextResponse.json({ ok: true, webhook: "taskinkitob" });
}
