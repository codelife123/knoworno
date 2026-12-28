# Know The World - Mobile Game - Project Handoff

## Core Idea
Mobile game (Android first, iOS later) - "How well do you know people in the world?"
Show a card of a famous person (celebrity, politician, sportsperson, etc.) from a country.
User guesses who it is by typing name (Hard mode) or selecting from 4 options (Easy mode).
If correct: earn XP + coins. If wrong: lose heart, lose streak.
Progression: XP, Levels, Coins, Streaks, Leaderboards, Country Unlocks.

## Key Decisions (Agreed)
- Stack: React Native + Expo (not bare React Native). One codebase for Android + iOS.
- Backend: Supabase (Postgres + Auth + Storage + Realtime). No custom Node backend for v1.
- Monetization: RevenueCat for Pro / IAP, AdMob for rewarded ads only. No interstitial ads mid-round.
- Fail Penalty: Hearts system (3 hearts), NOT hard 1hr / 1 day lockout.
  Hearts refill 1 per 20-30 mins (server time, not client clock). Watch ad = +1 heart instantly.
  Pro = Unlimited hearts + No ads + Exclusive packs.
- Answer Input: Both modes. Easy = 4-option multiple choice. Hard = Type name with fuzzy matching (accept first name, nicknames, typos, aliases like "CR7" for Ronaldo).
- Images: Use Wikimedia Commons / Wikipedia Creative Commons images only. Check licenses, credit where needed. DO NOT use Getty / paparazzi / Instagram scraped photos.
- Offline: Cache people cards locally (AsyncStorage / SQLite) for play with bad internet. Sync XP/coins/streak to Supabase when online.

## Game Modes (MVP + Later)
MVP (v1):
1. Country Run - 10 people from one country
2. Daily Challenge - 1 per day, streak bonus
3. Weekly Leaderboard

Later:
4. World Tour - Random country each round, unlock countries on map
5. Face Rush - 60 seconds, how many can you name?
6. Who's Older / Who's Richer - reuse same cards

## Economy / Progression
- XP per correct: +50 base. Bonus for Hard mode, no hints, fast answer.
- Coins: Used for hints. Reveal Letter = 50 coins, 50/50 = 100 coins, Reveal Country = Free.
- Hearts: 3 max. Lose 1 per wrong answer.
- Streaks: Daily streak gives bonus coins. Main retention engine.
- Levels / Titles: Tourist -> Explorer -> Globetrotter -> World Citizen
- Leaderboards: Weekly (resets Monday) + Friends + By Country. NOT one global all-time only (new players quit).

## Screens / Wireframe Built
Wireframe already built in previous chat (interactive):
1. Home - Logo, greeting, avatar, streak flame (7 days), XP bar (Level 12 Explorer 2450/3000), coins (1250), hearts (3/3), World Tour Continue card, Mode cards, Country packs horizontal scroll (Sri Lanka, Japan, Brazil, USA, India, UK), Daily Challenge banner
2. Play - Hearts, timer, score, Question 3/10, Country badge, Person card, Hint row, 4 options 2x2 grid, Easy/Hard toggle, Skip button
3. Result / Fail - Win: Score 8/10, XP, coins, badge. Fail: Out of hearts -> Wait 22 min / Watch Ad / Go Pro
4. Leaderboard - Tabs Weekly/Friends/By Country, Top 3 podium, list 4-10, user row highlighted
5. Shop / Pro - Pro card $4.99/mo or $29.99 lifetime, Coin packs, Hearts refill

## Supabase Schema (Proposed)
- profiles: user_id (uuid, FK auth.users), username, avatar_url, xp (int), coins (int), hearts (int), streak (int), level (int), last_played_at, created_at
- people: id, name (text), country (text), category (sport/celeb/politician/etc), image_url (text, Supabase Storage), difficulty (1-3), aliases (text[] for fuzzy matching)
- game_sessions / scores: id, user_id, mode (text), score, correct_count, xp_earned, played_at
- user_progress: user_id, country, unlocked (bool), best_score, completed_people (int[] or count)

## Security / Anti-Cheat Notes
- Hearts refill must use server time (Postgres now() / Edge Function), not client clock.
- Do not trust XP/coins sent from client for leaderboards. Validate server-side for v2.
- RLS: Users can only update their own profile row.

## MVP Scope - Build This First Only
- 10 countries x 15 people = 150 cards
- Multiple-choice mode only (add typing later)
- Hearts (3), coins, XP, streak
- One leaderboard (weekly)
- One pack unlockable with coins
- If retention 7+ days, then add typing mode, World Tour, Pro.

## Next Tasks for Coding Agent
1. Scaffold Expo + React Native + TypeScript project, folder structure: app/(tabs), components, lib/supabase.ts
2. Create Supabase project, run SQL for tables above + RLS policies + Storage bucket "people-images"
3. Build Home, Play, Result, Leaderboard, Shop screens matching wireframe logic
4. Implement game logic: random 10 questions per country, shuffle options, hearts, XP/coins, hints
5. Implement Auth (Google + Email) via Supabase Auth
6. Implement RevenueCat + AdMob placeholders
7. Seed 150 people with Wikimedia image URLs

## User Context
- User: Niroshan Nipuna, building indie Android game
- Location: Colombo, Sri Lanka (consider slow internet - offline cache important)
- Wants to move to Muse AI agent for actual codebase building

## Design System / Color Palette (FINAL - use exactly these)

The design was updated from generic navy/gold to this custom palette. Do NOT use blue/navy.

| Token | Hex | Usage |
|---|---|---|
| Primary / Accent Orange | #ffb44d | All CTAs, primary buttons, XP fill, coins, hearts, streak flame, active tab icon, confetti, podium 1st place, Pro highlights |
| Deep Forest Dark | #092224 | Header background, bottom tab bar, person card background, primary text on light, Pro card background, active toggle |
| Paper Off-White | #f3f1e7 | Main screen background, card background (instead of pure white), text on dark |
| Light Mint Sage | #dcecdf | Secondary cards, XP track, inactive pills, hint buttons, country pack borders, 2nd/3rd podium |

### Tailwind / NativeWind Config
```js
// tailwind.config.js - extend colors
colors: {
  primary: '#ffb44d',
  forest: '#092224',
  paper: '#f3f1e7',
  mint: '#dcecdf',
}
```

### React Native StyleSheet Tokens
```ts
export const COLORS = {
  primary: '#ffb44d',
  forest: '#092224',
  paper: '#f3f1e7',
  mint: '#dcecdf',
} as const;
```

### UI Rules
- Phone / screen background: paper (#f3f1e7), NEVER pure white #FFFFFF
- Header + Bottom Tab Bar: forest (#092224) bg, paper text, primary active icon
- Primary Button: primary (#ffb44d) bg, forest (#092224) text, bold, rounded-full (999px)
- Secondary Card: mint (#dcecdf) bg, forest text, rounded-2xl (16-20px)
- Person Card: forest (#092224) bg, paper text, large rounded-3xl (24px)
- XP Bar: mint track, primary fill
- Answer Button Default: paper/white bg, mint border, forest text
- Answer Correct: mint bg, forest 2px border, check icon
- Answer Wrong: primary at 20% opacity bg, forest text with strikethrough
- Easy/Hard Toggle + Leaderboard Tabs: mint pill container, active = forest bg + paper text
- Pro Card: forest bg, paper text, primary button, mint check icons
- Feel: Warm, editorial, travel journal + modern indie game. NOT cold blue trivia.

### Wireframe Files
- v1 Wireframe (navy/gold, old): know_world_game_wireframe_agentic_artifact_803346180039_0207d3a8d58b.html
- v2 Wireframe (FINAL palette): know-world-orange-palette_agentic_artifact_877136847977_b844a717170e.html
- Use v2 as design reference. Match its layout and colors exactly when building React Native screens.
