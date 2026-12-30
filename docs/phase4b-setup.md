# Phase 4B setup — server gameplay, stats, leaderboard

Phase 4B moves gameplay to the server: rounds are issued by Supabase,
answers/hints/hearts are applied by RPCs, recognition-vs-name stats come
from real first attempts, and Weekly/Country leaderboards are real.
The 10 seeded faces and initials placeholders stay until the separate
content step (notable-people dataset as candidate pool + cleared photos).

## 1. Paste the SQL (one time, after Phase 4A)

Prerequisite: Phase 4A migration already pasted and login/onboarding
working (`docs/phase4a-setup.md`).

1. Pull `main`.
2. Open `supabase/migrations/20261230120000_phase4b_server_gameplay.sql`.
3. Supabase Dashboard → **SQL Editor** → New query.
4. Paste the whole file → **Run**. It should finish with no errors.
5. Safe to re-run if it partially failed or you paste it twice.

What it adds: `session_people` deck table (RLS, own-select only),
`is_practice`/counts on sessions, result snapshots for idempotent
retries, `last_mock_ad_at` on profiles, and RPCs `start_round`,
`apply_game_result`, `purchase_hint`, `finish_round`,
`grant_mock_ad_heart`, `get_home_state`, `get_leaderboard`,
`get_face_stats` (all security definer, `auth.uid()` only, anon execute
revoked). `get_my_profile` now also syncs weekly XP to the current
UTC week. No direct client writes anywhere.

## 2. Verify in the dashboard

```sql
select count(*) from public.session_people; -- 0 before first server round

select tablename, rowsecurity from pg_tables
where schemaname = 'public' order by tablename;
-- every row: rowsecurity = true (incl. session_people)

select proname from pg_proc
where pronamespace = 'public'::regnamespace
  and proname in ('start_round','apply_game_result','purchase_hint',
                  'finish_round','grant_mock_ad_heart','get_home_state',
                  'get_leaderboard','get_face_stats')
order by proname;
-- expected: all 8 rows
```

Also check Dashboard → Advisors → Security for new warnings.

## 3. Test on device

```bash
npm install
npx expo start
```

1. Sign in (Google or magic link) → Home shows your server XP/coins/
   hearts/streak. **Continue — World Tour** (Sri Lanka pack is
   “Coming soon” until it has 5+ faces; every pack under 5 faces is).
2. Play World Tour: answer Yes/No → pick from 3 names → reveal.
   Correct = +100/+50 XP/+10 coins, wrong Yes = −1 heart, No = +10.
   Reveal says “New face — stats coming” until a face reaches 30 first
   attempts, then real recognition/name percentages appear.
3. Paid hints (after Yes): Remove one / First letter cost 50 coins
   each, once per face. Coins in the header drop immediately.
4. Daily Quiz: same 10 faces/order all day (UTC). Finish it, replay →
   practice round: no XP/coins/heart loss, paid hints disabled.
5. Board: Weekly and Country show real usernames (yours highlighted,
   even at 0 XP). Friends shows “coming soon”. No mock rivals.
6. Out of hearts: scored rounds block; mock ad grants +1 heart via
   server (30-minute cooldown), refill is 1 per 30 min server time.
7. Kill the app mid-round and reopen the same mode: the round resumes
   where you left off; already-applied rewards never double-pay.
8. Airplane mode mid-answer: you get a retry button; the same answer
   re-sends with the same idempotency key.

## Notes / limits

- Online required for server rounds; no offline queue in 4B.
- Phase 3 local progress is not imported. Local demo still runs when
  `.env` is missing or you choose it from the setup screen, clearly
  labelled with sample stats/mock rivals.
- Initials placeholders remain until photos are licence-cleared in the
  content step. The notable-people dataset is a candidate pool only —
  nothing from it is imported yet.
- Mock ad heart is server-granted with a 30-minute cooldown until real
  AdMob rewarded ads land in Phase 5.
- Stats: global rates at 30+ first attempts; your-country segment at
  30+ first attempts from that country; age-group stats internal only.
- Leaderboard resets Monday 00:00 UTC; username/country/XP only.
