# Phase 4A setup — Supabase schema, Auth, onboarding

Phase 4A adds the backend foundation and sign-in. Gameplay still runs on
the Phase 3 local profile; server-issued rounds, `apply_game_result`,
real stats and leaderboard sync land in **Phase 4B**. Nothing here fakes
that sync.

## 1. Create your `.env` (your own checkout)

In the repo root, create `.env` (gitignored, never commit it):

```env
EXPO_PUBLIC_SUPABASE_URL=https://<your-project-ref>.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable key from Project Settings → API>
```

The publishable key is safe in the client. **Never** put the secret /
service-role key or the database password in the app, repo, or chat.
Legacy `EXPO_PUBLIC_SUPABASE_ANON_KEY` is also accepted as a fallback.
Without `.env`, the app runs in local demo mode with no login gate.

## 2. Google sign-in configuration (already done by Z)

- Google Cloud → OAuth client ID type **Web application**, authorized
  redirect URI exactly:
  `https://<your-project-ref>.supabase.co/auth/v1/callback`
- Supabase Dashboard → Authentication → Providers → Google: enabled,
  Client ID + Client Secret pasted there only.
- Supabase Dashboard → Authentication → URL Configuration → Redirect URLs:
  - `knoworno://**`
  - `exp://**` (dev project only; never add to a prod project)

Google's list and Supabase's list are different hops:
Google → Supabase callback, then Supabase → `knoworno://auth-callback`.
Missing either one is the classic silent sign-in failure.

Email magic links use the same redirect URLs; no extra setup for dev
(Supabase's built-in mailer is rate-limited — configure custom SMTP
before launch).

## 3. Paste the SQL (one time)

1. Open `supabase/migrations/20261229120000_phase4a_foundation.sql`.
2. Supabase Dashboard → **SQL Editor** → New query.
3. Paste the whole file → **Run**. It should finish with no errors.
4. It is idempotent where practical, so re-running after a partial
   failure is safe. If you already pasted an earlier version of this
   file, paste the updated file once more and run it — the audit fixes
   (onboarding guard, username-only leaderboard views) are folded in
   and re-pasting is safe.

What it creates: `profiles`, `country_packs`, `people`, `pack_people`,
`game_sessions`, `attempts`, `weekly_scores`, `hint_purchases`,
`user_progress`; views `face_stats`, `leaderboard_weekly`,
`leaderboard_country` (username-only — no Google display name/avatar,
no email/age);
RPCs `complete_onboarding`, `refill_hearts`, `get_my_profile`,
`delete_my_account`; profile-creation trigger on sign-up; RLS on every
table with **no direct client writes** (economy changes only via RPCs);
`people-images` storage bucket (public read, no client uploads);
seed of 10 packs (India/USA inactive) and the 10 mock faces with
`image_url` null until photos are licence-cleared.

## 4. Verify in the dashboard

Run these in the SQL Editor; expected results in comments:

```sql
select count(*) from public.people;        -- 10
select count(*) from public.country_packs; -- 10 (8 active)
select count(*) from public.pack_people;   -- 10

-- RLS on everywhere:
select tablename, rowsecurity from pg_tables
where schemaname = 'public' order by tablename;
-- every row: rowsecurity = true

-- RPCs not callable by anon:
select proname, proacl from pg_proc
where pronamespace = 'public'::regnamespace
  and proname in ('complete_onboarding','refill_hearts',
                  'get_my_profile','delete_my_account');
-- grants should include authenticated, not anon/public

-- Leaderboard views are username-only:
select column_name from information_schema.columns
where table_schema = 'public' and table_name = 'leaderboard_weekly'
order by ordinal_position;
-- expected: rank, username, country_code, weekly_xp, weekly_score,
-- week_start_date (no display_name, no avatar_url)
```

Also check Dashboard → Advisors → Security: no RLS-disabled or
mutable-search-path warnings for the new objects. (Views
`leaderboard_*`/`face_stats` intentionally run as owner to expose
public-safe cross-user fields; that is documented in the migration.)

## 5. Test sign-in on device

```bash
npm install
npx expo start
```

1. App should open on the **login** screen (env present, no session).
2. **Continue with Google** → browser → back into the app →
   **onboarding** (username, country default Sri Lanka, age group,
   13+ confirm) → Home with your `@username` in the Account section.
3. If you see **“Backend setup pending”**, the SQL in step 3 has not
   run yet — run it, then tap retry (or continue in local demo).
4. Sign out from Home → Account; sign back in — onboarding should be
   skipped. Email magic link should behave the same.
5. Troubleshooting:
   - `redirect_uri_mismatch` from Google → callback URI missing/mistyped
     in Google Cloud.
   - Browser closes, app does nothing → `knoworno://**` / `exp://**`
     missing from Supabase Redirect URLs.
   - Works in Expo Go, fails in a build → `knoworno://**` missing.

## Notes / limits

- Fresh server profile on first login (100 welcome coins, 3 hearts);
  Phase 3 local progress is **not** imported (client-trusted).
- Hearts refill RPC uses server time; gameplay still local until 4B.
- Account deletion is available in Home → Account and cascades.
- Privacy/terms links on the login screen are placeholders until launch.
