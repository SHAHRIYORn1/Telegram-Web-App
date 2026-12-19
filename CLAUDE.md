# Olaja To'rt Markazi — Telegram Mini App

## Project Overview
- **Project Name:** Olaja To'rt Markazi (`olaja-tort-miniapp`)
- **Stack:** Next.js (App Router, TypeScript), Tailwind CSS, PostgreSQL (Neon), Telegram WebApp SDK
- **Languages:** Uzbek (Latin), Uzbek (Cyrillic), Russian

## Environment Variables
Required in `.env.local` (and Vercel Project Environment Variables):
- `TELEGRAM_BOT_TOKEN` — Telegram Bot API token from `@BotFather`
- `ADMIN_TELEGRAM_IDS` — Comma-separated Telegram numeric user IDs allowed to access the Admin Panel and receive order notifications
- `DATABASE_URL` — PostgreSQL connection string (Neon pooled URL recommended)

## Local Development
```bash
npm install
npm run dev
```

## Production Deploy Procedure (Vercel)
```bash
npx vercel deploy --prod --yes --token "$VERCEL_TOKEN"
```
Make sure environment variables (`TELEGRAM_BOT_TOKEN`, `ADMIN_TELEGRAM_IDS`, `DATABASE_URL`) are configured in Vercel production environment before or during deployment.
