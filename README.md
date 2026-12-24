# GetLockedIN

A simple, free, public dream tracker where anyone can write down their dream, share where they started, post quick updates showing where they are right now, and display AI tokens burned across coding/AI agents.

## What's Included End-to-End

- **Public Wall of Dreams (`/explore`)** — Browse, search, filter by category/stage/AI-fueled, and cheer on real public dreams with zero sign-in required.
- **Shareable Public Dreamboards (`/u/[username]`)** — Clean personal link showing bio, dreams, consistency activity heatmap, AI fuel breakdown, and recent progress updates.
- **Individual Dream Journeys (`/u/[username]/[dreamId]`)** — Full "Where it started" vs. "Where they are now" snapshot, milestones, dream-specific AI token burn, and chronological update timeline.
- **Flexible Progress Tracking** — Track dreams by **Number** (`₹`, `$`, `km`, `books`, `users`, etc.), **Milestones** (step-by-step checklist), or **Progress %** slider.
- **10-Second Progress Check-Ins** — Update current progress, attach optional proof links, celebrate reaching 100% with confetti, and light up your consistency streak automatically.
- **AI Agents & Tokens Burned** — Track tokens burned across Claude / Claude Code, Gemini, ChatGPT / Codex, OpenCode, Cursor, Antigravity, Windsurf, Copilot, DeepSeek, or custom agents (profile-wide and per-dream), manually with `1.5M` / `450K` shorthand or automatically via `POST /api/agent-usage` using a personal SHA-256 hashed CLI sync key.
- **Frictionless Free Auth** — Supabase Email + Password, Magic Link, and Google/GitHub OAuth (100% free, no paywall).
- **Optional Stripe Revenue Sync** — Founders can connect a read-only Stripe Restricted Key (`rk_live_...`) in Settings to sync live balance into a revenue dream.

## Quick Start (Local)

```bash
npm install
cp .env.example .env.local
# Fill in your Supabase credentials in .env.local
npm run dev
```

Open `http://localhost:3000`.

## Database Setup (Supabase)

- **Fresh Supabase project**: Run [`src/lib/schema.sql`](./src/lib/schema.sql) in your Supabase SQL Editor.
- **Upgrading an existing GetLockedIN database**: Run [`src/lib/migration.sql`](./src/lib/migration.sql) in your Supabase SQL Editor (safe and idempotent — preserves existing profiles and goals).

### Auth Configuration in Supabase
In your Supabase Dashboard → **Authentication → URL Configuration**:
- Set **Site URL** to your live Cloudflare domain (e.g., `https://getlockedin.live`).
- Add redirect URLs:
  - `http://localhost:3000/auth/callback`
  - `https://getlockedin.live/auth/callback`
- Optionally enable **Google** and **GitHub** providers under **Authentication → Providers**.

## Deploying to Cloudflare Workers (OpenNext)

This project is configured for **Cloudflare Workers** using [`@opennextjs/cloudflare`](https://opennext.js.org/cloudflare) (`wrangler.jsonc` + `open-next.config.ts`).

### Option A: Automatic Deploys via Cloudflare Dashboard (GitHub)
1. Go to **Cloudflare Dashboard → Compute (Workers) → Workers & Pages → Create → Import a repository** and select `sumitttt4/GetLockedIN`.
2. Configure Build settings:
   - **Build command:** `npx opennextjs-cloudflare build`
   - **Deploy command:** `npx opennextjs-cloudflare deploy`
3. Add Environment Variables under **BOTH Build Variables AND Worker Variables & Secrets**:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `NEXT_PUBLIC_APP_URL` (e.g., `https://getlockedin.live`)
4. Attach your custom domain (`getlockedin.live`) under **Worker → Settings → Domains & Routes**.

### Option B: Deploy from CLI
```bash
npx wrangler login
npm run preview   # Test locally inside Cloudflare workerd runtime
npm run deploy    # Build with OpenNext and deploy to Cloudflare Workers
```

## Environment Variables

See [`.env.example`](./.env.example):

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
NEXT_PUBLIC_APP_URL=https://getlockedin.live
```
