# LEVELS 🏆

A Solo Leveling–inspired habit and fitness gamification app for Android. Complete
daily quests (push-ups, sit-ups, squats, running), earn EXP, and level up.

**Status:** Early development — auth, daily quests, and the XP/leveling system are live.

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
Run the contents of [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql)
in **Supabase Dashboard → SQL Editor**. It creates:
- `profiles` + `progress` tables (with trigger to auto-create rows on signup)
- Row Level Security policies (users can only access their own data)
- `get_level()` RPC — the XP/leveling math, kept server-side

### 4. Run
```bash
npx expo start
```
Scan the QR code with Expo Go (Android) or press `a` for an emulator.

## Game Rules

- **25 reps** (push-ups/sit-ups/squats) = 1 EXP
- **1,600 m run** = 1 EXP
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
- [ ] Stats screen — history + charts
- [ ] Daily quest push notifications
- [ ] Items screen
- [ ] Signed APK / Play Store release

## License

ISC
