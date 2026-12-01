# The Curry Conglomerate 🌶️

A private, mobile-first dark-mode Sheffield curry syndicate PWA for **Luke, James, Liam Bagge, Liam Draycott, and Sam** — built with Next.js (App Router), TypeScript, Tailwind CSS, Framer Motion, Leaflet, Drizzle ORM, and Neon Lakebase Postgres.

## Features

- **The 5 Council Seats**: Zero-friction seat picker persisted in `localStorage`, editable Council nicknames/titles, and optional 4-digit anti-sabotage PIN locks.
- **8-Category Council Ballots**: Ambience, Price (auto-curved `£30=9`, `£40=6`, `£45=5` with manual override), Service, Starters, Mains, Popadoms, After care (**Hot Wipes ✅ / NO WIPES ❌** + mints), and Drinks (**0% Beer Price £** + **Ginger Beer / Finer Beer Status**).
- **The Shopping List & Wheel of Spice**: Shared Sheffield backlog with live upvoting, `#1 Next Target` slot, animated roulette wheel (with upvote weighting), and one-tap **"We Ate Here — Summon Council"** graduation.
- **Interactive Dark-Mode Sheffield Map**: CartoDB `dark_all` Leaflet map with pulsing crimson wax-seal pins (rated) and gold target pins (queued), neighborhood fly-to pills, and slide-up venue dossiers.
- **Council Stats, Hall of Fame & Relics**: Category champions, `£/point` value ratio, No-Wipes Hall of Shame, Worst 0% Beer Rip-Offs, individual member scoring profiles, **Sacred Texts / In-Jokes Editor**, **Sheriff Woody Liam Curry Feast**, and **Emergency Boost Bar™** animations.

## Quick Start (Local)

```bash
npm install
npm run dev
```

Without a `DATABASE_URL`, the app boots immediately using a local persistent JSON vault (`data/local-store.json`) pre-seeded with **Urban Choola** (Liam Bagge's inaugural ballot) and 5 queued Sheffield curry houses.

## Deploying to Vercel + Neon Lakebase Postgres

1. Create a Neon project (recommended region: `eu-west-2` London for Sheffield speed) and copy both connection strings:
   - `DATABASE_URL` (pooled `-pooler` string for app runtime)
   - `DATABASE_URL_UNPOOLED` (direct string for Drizzle schema pushes)
2. Copy `.env.example` to `.env` locally and paste your connection strings.
3. Push the Drizzle schema and seed the inaugural data:
   ```bash
   npm run db:push
   npm run db:seed
   ```
4. Deploy to Vercel and add `DATABASE_URL` (and optionally `DATABASE_URL_UNPOOLED`) in **Vercel Project Settings → Environment Variables**.
5. On iPhone Safari, open your Vercel URL, tap **Share → Add to Home Screen** to install **Curry Cult** as a full-screen iOS PWA.
