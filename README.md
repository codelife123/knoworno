# KnowOrNo

Know them by face? Know them by name?

A mobile game: see a famous face, answer **Know them? Yes / No**, and if Yes
pick the name from 3 options. The reveal shows recognition-vs-name stats —
for example, "90% recognize this face, only 60% can name them."

Country packs, Daily Challenge and leaderboards structure the game
(Know The World spec in `docs/`); the Yes/No card loop is the core.

## Status

- **Phase 1 — Scaffold + Foundation: done.** Expo SDK 58, TypeScript,
  Expo Router, NativeWind palette, Supabase stub, types and game constants.
- **Phase 2 — Mock screens + playable flow: done.** Home, Play, Board and
  Shop tabs plus a Result screen, matching the wireframe adapted to the
  Yes/No → 3-names loop. Clickable with local mock state only: 10 mock
  faces with initials placeholders (no photos yet), percentages labelled
  "Sample stats", nothing persisted, shop buttons are placeholders.
- **Phase 3 — Local game logic + persistence: done.** Pure game engine
  (`src/lib/game-engine.ts`) with unit tests, AsyncStorage-backed profile
  (`game-storage.ts` / `game-context.tsx`): fresh Level 1 Tourist profile
  with 100 welcome coins, rewards applied per answer, hearts refill
  1 per 30 min with countdown, paid hints enforced (50 coins), levels/
  titles from cumulative XP, daily streak, weekly XP reset Monday,
  World Tour shuffle + date-seeded Daily deck. Local clock only — server
  time and anti-cheat arrive with Supabase.
- **Phase 4A — Supabase foundation + Auth + onboarding: done, tested.**
  Migration SQL (schema, RLS with no direct client writes,
  onboarding/refill/profile/delete RPCs, seed packs + 10 faces),
  Google PKCE + email magic-link sign-in, onboarding (unique username,
  country, age group, 13+ gate), route guard, setup-pending screen.
  Setup steps: `docs/phase4a-setup.md`.
- **Phase 4B — Server gameplay, stats, leaderboard: done (code).**
  Server-issued rounds (`start_round`), server-applied answers
  (`apply_game_result`, idempotent), server hints/hearts (mock ad heart
  with 30-min cooldown until Phase 5), real first-attempt
  recognition/name stats (shown at 30+ sample), real Weekly/Country
  leaderboard (Monday 00:00 UTC, username-only), Daily scored once per
  UTC day then practice. Packs under 5 faces are Coming soon.
  Paste `supabase/migrations/20261230120000_phase4b_server_gameplay.sql`
  once after 4A — steps in `docs/phase4b-setup.md`. Faces/photos are
  still the 10 seeded initials placeholders; the notable-people
  dataset is a candidate pool for the separate content step.
- Phase 5 — Monetization placeholders (RevenueCat, AdMob rewarded).

No typing/Hard mode. Login is required when Supabase is configured; country and age group are
confirmed in onboarding after sign-in (Google does not reliably provide them).

## Stack

- Expo + React Native + TypeScript (SDK 58)
- NativeWind 4.2.7 + Tailwind CSS 3
- Supabase (Auth + Postgres + Storage) — stub only in Phase 1
- RevenueCat / AdMob placeholders in Phase 5

## Colors

| Token | Hex |
|---|---|
| primary | `#ffb44d` |
| forest | `#092224` |
| paper | `#f3f1e7` |
| mint | `#dcecdf` |

Background is paper. Never blue/navy/pure white.

## Scoring (approved)

- Yes + correct: +100 score, +50 XP, +10 coins
- Yes + wrong: 0, −1 heart
- No: +10 score, 0 XP/coins, no heart loss
- 3 hearts, refill 1 per 30 minutes (local timer in Phase 3, server time in Phase 4)
- Hints: category/country free, remove one wrong name 50 coins,
  first letter 50 coins
- Stats count first attempts only, shown after 30+ first attempts

Constants live in `src/constants/game.ts`.

## Setup

```bash
npm install
cp .env.example .env   # fill in Supabase values; without it, local demo mode
npx expo start
```

Environment variables (`.env`, never committed):

```bash
EXPO_PUBLIC_SUPABASE_URL=
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
```

Without them, `src/lib/supabase.ts` exports `supabase = null` and the app
runs in local demo mode. Legacy `EXPO_PUBLIC_SUPABASE_ANON_KEY` also works.
Never put the secret/service-role key or DB password in `.env`.

## Verification

```bash
npm test                 # game-engine unit tests (jest-expo)
npx tsc --noEmit
npx expo-doctor
npx expo export --platform android
```

## Layout

- `src/app/` — Expo Router routes: `(tabs)/` Home/Play/Board/Shop + `result.tsx`
- `src/components/` — shared components
- `src/constants/` — `colors.ts`, `game.ts`, `theme.ts`
- `src/lib/` — `game-engine.ts` (pure rules), `game-storage.ts`,
  `game-context.tsx`, `supabase.ts`, `auth-context.tsx`, `auth-helpers.ts`,
  `countries.ts`, `server-game.ts` (4B RPC client), `mock-data.ts`
  (local-demo faces/packs/board)
- `supabase/migrations/` — Phase 4A + 4B SQL to paste in the dashboard
- `src/types/` — Person/Face, UserProfile, FaceStats, attempts
- `docs/` — spec summary and v2 wireframe

App identity: display name `KnowOrNo`, slug/scheme `knoworno`,
Android package / iOS bundle ID `com.knoworno.app`.
