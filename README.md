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
- Node.js **22.13+** (pinned in `.nvmrc`; Expo SDK 58 does not support older releases)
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
- [`supabase/migrations/0008_daily_quest_lock.sql`](supabase/migrations/0008_daily_quest_lock.sql) — atomic once-per-day quest completion RPC
- [`supabase/migrations/0009_exams.sql`](supabase/migrations/0009_exams.sql) — exam results table (INT track)

### 4. Configure AI / Great Sage (optional, free providers with fallback)
The app talks to the `ai-assistant` Edge Function. If the function is unavailable the client falls back to a local mock and labels the reply **LOCAL FALLBACK**; live replies show **LIVE · <provider>**. To enable the real multi-provider flow:
```bash
# Set one or more provider secrets (function skips providers without keys)
supabase secrets set GEMINI_API_KEY=... GROQ_API_KEY=... OPENROUTER_API_KEY=...

# Deploy the function
supabase functions deploy ai-assistant
```
- Apply migrations `0004` and `0005` in Supabase SQL Editor (server-side insight cache + daily usage cap).
- Default models live in `supabase/functions/ai-assistant/index.ts`. Override any of them without editing code via `GEMINI_MODEL`, `GROQ_MODEL`, `OPENROUTER_MODEL`, or `ANTHROPIC_MODEL` secrets.
- Anthropic (`ANTHROPIC_API_KEY`) is supported as an optional last-resort provider if configured. Do not hardcode keys in the app.
- Failed requests are not cached, so the next load retries the live function. The daily insight card has a **REFRESH** action that bypasses both local and server caches.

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
| `npm start` | Start the dev server (`npx expo start`) |
| `npm run typecheck` | Typecheck (`tsc --noEmit`) |
| `npm run lint` | Lint (`expo lint`) |
| `npm test` | Run the Vitest suite |
| `npx expo-doctor` | Diagnose project issues |

CI runs typecheck, lint, and tests on every pull request and on `main`. If your local Node is older than 22.13, upgrade before running the checks (`.nvmrc` is provided for nvm/fnm users).

## Release Checklist

### One-time setup
- Node.js **22.13+** and the Supabase CLI linked to the project.
- Deploy the account-deletion function (requires the project's service-role secret, which Supabase injects automatically):
  ```bash
  supabase functions deploy delete-account
  ```
- Publish the legal pages with **GitHub → Settings → Pages → Deploy from a branch → `main` / `docs`**. Expected URLs:
  - `https://golden73.github.io/Levels/privacy.html`
  - `https://golden73.github.io/Levels/account-deletion.html`
- In Play Console, set the privacy policy URL and account-deletion URL, complete Data safety, and add store assets.

### Build and submit
```bash
# Internal APK for device testing
npx eas-cli@latest build --profile preview --platform android

# Play Store bundle
npx eas-cli@latest build --profile production --platform android
npx eas-cli@latest submit --profile production --platform android
```

These commands are documented only — do not run a build or submit without explicit approval.

### Before release
- [ ] Apply `supabase/migrations/0011_m2_rest_days.sql` in Supabase (weekend rules + shop RPC)
- [ ] `npm run typecheck`, `npm run lint`, and `npm test` pass
- [ ] CI is green on `main`
- [ ] Delete a throwaway account and confirm the auth user and all rows are gone
- [ ] Privacy and account-deletion URLs load publicly
- [ ] Version code is incremented by EAS remote versioning

## Roadmap

- [x] Supabase auth (login/signup)
- [x] Today screen — quest checklist + animated XP bar
- [x] Stats screen — history + charts
- [x] Daily quest reminders (local notifications)
- [x] Items screen (shop, inventory, gold)
- [x] Great Sage — live multi-provider Edge Function with labelled local fallback
- [x] Exam-driven INT track + WILL consistency stat
- [x] Launch hardening: email-only login, RLS write lockdown, error reporting
- [x] Fixed weekend rhythm: Saturday 50% targets/half reward, Sunday full rest
- [x] Streak v1, first-run target onboarding, offline quest queue, Sage v2 context
- [ ] Signed APK / Play Store release

## License

ISC
