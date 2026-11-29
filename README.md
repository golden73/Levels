# LEVELS 🏆

A Solo Leveling–inspired habit and fitness gamification app for Android. Complete
daily quests (push-ups, sit-ups, squats, steps), earn EXP, and level up.

**Status:** Early development — auth (username or email), daily quests, and the XP/leveling system are live.

## Tech Stack

| Layer | Tech |
|---|---|
| App | React Native (Expo SDK 58), TypeScript, Expo Router |
| Auth | Supabase Auth (email/password) |
| Database | Supabase Postgres + Row Level Security |
| State | Zustand |
| Validation | Zod |

## Project Structure

```
src/
├── app/            # Expo Router — routes only (auth screens, tabs)
├── providers/      # AppProviders, AuthProvider, ThemeProvider
├── features/       # Domain features: auth, level (quests/XP), stats, profile, items
│   └── <feature>/  # api/, hooks/, store/, schemas.ts
├── services/       # Supabase client, storage
├── shared/         # Reusable UI (Button, Input, Text, Screen), hooks, utils
├── theme/          # Design tokens (colors, spacing, typography)
├── config/         # Typed env access
└── assets/         # Images, fonts, icons

supabase/
└── migrations/     # SQL schema + leveling RPC (single source of truth)
```

## Getting Started

### Prerequisites
- Node.js 20+
- Expo Go app on your phone (or an Android emulator)

### 1. Install
```bash
npm install
```

### 2. Configure environment
```bash
cp .env.example .env
```
Fill in your values from **Supabase Dashboard → Settings → API**:
- `EXPO_PUBLIC_SUPABASE_URL` — your project URL
- `EXPO_PUBLIC_SUPABASE_ANON_KEY` — your publishable (anon) key

### 3. Set up the database
Run the SQL migrations in **Supabase Dashboard → SQL Editor** in order:
- [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql) — profiles/progress tables, RLS, and `get_level()` RPC
- [`supabase/migrations/0002_daily_progress.sql`](supabase/migrations/0002_daily_progress.sql) — daily history table for stats charts
- [`supabase/migrations/0003_items.sql`](supabase/migrations/0003_items.sql) — gold currency and item inventory tables
- [`supabase/migrations/0004_ai_insight_cache.sql`](supabase/migrations/0004_ai_insight_cache.sql) — daily AI insight cache
- [`supabase/migrations/0005_ai_usage.sql`](supabase/migrations/0005_ai_usage.sql) — per-user daily AI usage cap
- [`supabase/migrations/0006_rename_run_to_steps.sql`](supabase/migrations/0006_rename_run_to_steps.sql) — renames the run quest to steps (values unchanged)
- [`supabase/migrations/0007_username_login.sql`](supabase/migrations/0007_username_login.sql) — resolves usernames to emails for login

### 4. Configure AI / Great Sage (optional, free providers with fallback)
The app uses a mock Sage by default in the current client until you configure and enable the Edge Function flow as needed. To enable the real multi-provider Edge Function:
```bash
# Set one or more provider secrets (function skips providers without keys)
supabase secrets set GEMINI_API_KEY=... GROQ_API_KEY=... OPENROUTER_API_KEY=...

# Deploy the function
supabase functions deploy ai-assistant
```
- Apply migration `0005` (and `0004` if not already applied) in Supabase SQL Editor.
- Provider/model names in `supabase/functions/ai-assistant/index.ts` are placeholders marked **“verify current free model before deploy”**. Confirm current free-tier model IDs before deploying.
- Anthropic (`ANTHROPIC_API_KEY`) is supported as an optional last-resort provider if configured. Do not hardcode keys in the app.

### 5. Run
```bash
npx expo start
```
Scan the QR code with Expo Go (Android) or press `a` for an emulator.

## Game Rules

- **25 reps** (push-ups/sit-ups/squats) = 1 EXP
- **1,600 steps** = 1 EXP
- Daily quest checkboxes reset at midnight (`quest_mask`)
- **Hard levels**: level 1 and every 10th level require double XP

## Scripts

| Command | Description |
|---|---|
| `npx expo start` | Start the dev server |
| `npx tsc --noEmit` | Typecheck |
| `npx expo lint` | Lint |
| `npx expo-doctor` | Diagnose project issues |

## Roadmap

- [x] Supabase auth (login/signup)
- [x] Today screen — quest checklist + animated XP bar
- [x] Stats screen — history + charts
- [x] Daily quest reminders (local notifications)
- [x] Items screen (shop, inventory, gold)
- [ ] Signed APK / Play Store release

## License

ISC
