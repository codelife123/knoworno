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
- Phase 3 — Game logic: hearts, XP/coins, hints.
- Phase 4 — Supabase: Auth, RPCs, leaderboard. Mock data until then.
- Phase 5 — Monetization placeholders (RevenueCat, AdMob rewarded).

No typing/Hard mode. Login will be required; country and age group are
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
- 3 hearts, refill 1 per 30 minutes (server time, Phase 4)
- Hints: category/country free, remove one wrong name 50 coins,
  first letter 50 coins
- Stats count first attempts only, shown after 30+ first attempts

Constants live in `src/constants/game.ts`.

## Setup

```bash
npm install
cp .env.example .env   # optional in Phase 1/2; app runs on mock data
npx expo start
```

Environment variables (`.env`, never committed):

```bash
EXPO_PUBLIC_SUPABASE_URL=
EXPO_PUBLIC_SUPABASE_ANON_KEY=
```

Without them, `src/lib/supabase.ts` exports `supabase = null` and
`isSupabaseConfigured = false`.

## Verification

```bash
npx expo-doctor
npx tsc --noEmit
npx expo export --platform android
```

## Layout

- `src/app/` — Expo Router routes: `(tabs)/` Home/Play/Board/Shop + `result.tsx`
- `src/components/` — shared components
- `src/constants/` — `colors.ts`, `game.ts`, `theme.ts`
- `src/lib/` — `supabase.ts` stub, `mock-data.ts` (Phase 2 mock faces/packs/board)
- `src/types/` — Person/Face, UserProfile, FaceStats, attempts
- `docs/` — spec summary and v2 wireframe

App identity: display name `KnowOrNo`, slug/scheme `knoworno`,
Android package / iOS bundle ID `com.knoworno.app`.
