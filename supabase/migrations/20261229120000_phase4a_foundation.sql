-- KnowOrNo Phase 4A foundation: schema, RLS, RPCs, seed.
-- Paste once into Supabase Dashboard -> SQL Editor -> Run.
-- Idempotent where practical, so re-pasting this updated file is safe if
-- an earlier version already ran (audit patch folded in 2026-12-30:
-- complete_onboarding ALREADY_ONBOARDED guard, username-only leaderboard
-- views). No service-role/secret values belong here.
-- Server gameplay RPCs (start_round / apply_game_result) land in Phase 4B;
-- tables below are ready for them and clients get no direct write access.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- profiles
create table if not exists public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  username text unique check (username is null or username ~ '^[a-z0-9_]{3,20}$'),
  display_name text,
  avatar_url text,
  country_code char(2) check (country_code is null or country_code ~ '^[A-Z]{2}$'),
  age_group text check (age_group is null or age_group in ('13-17','18-24','25-34','35-44','45+')),
  xp integer not null default 0 check (xp >= 0),
  coins integer not null default 100 check (coins >= 0),
  hearts integer not null default 3 check (hearts between 0 and 3),
  hearts_updated_at timestamptz not null default now(),
  streak integer not null default 0 check (streak >= 0),
  last_completed_date date,
  weekly_xp integer not null default 0 check (weekly_xp >= 0),
  week_start_date date,
  rounds_completed integer not null default 0 check (rounds_completed >= 0),
  total_score bigint not null default 0 check (total_score >= 0),
  onboarded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- content
create table if not exists public.country_packs (
  id text primary key,
  name text not null,
  country_code char(2) not null check (country_code ~ '^[A-Z]{2}$'),
  flag_emoji text not null,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  unlock_cost_coins integer check (unlock_cost_coins is null or unlock_cost_coins >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.people (
  id text primary key,
  name text not null,
  country_code char(2) not null check (country_code ~ '^[A-Z]{2}$'),
  country_name text not null,
  category text not null check (category in ('sport','cinema','music','creators','public-life','other')),
  hint text not null,
  distractors text[] not null check (cardinality(distractors) = 2),
  difficulty integer not null default 2 check (difficulty between 1 and 3),
  image_url text,
  image_source_url text,
  image_author text,
  image_license text,
  image_license_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.pack_people (
  pack_id text not null references public.country_packs (id) on delete cascade,
  person_id text not null references public.people (id) on delete cascade,
  sort_order integer not null default 0,
  primary key (pack_id, person_id)
);

-- ---------------------------------------------------------------- gameplay
create table if not exists public.game_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  mode text not null check (mode in ('tour','daily','country')),
  pack_id text references public.country_packs (id) on delete set null,
  status text not null default 'active' check (status in ('active','completed','abandoned')),
  score integer not null default 0,
  correct_count integer not null default 0 check (correct_count >= 0),
  xp_earned integer not null default 0 check (xp_earned >= 0),
  coins_earned integer not null default 0 check (coins_earned >= 0),
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  -- Set only for the one scored Daily attempt per UTC day (Phase 4B);
  -- practice replays leave daily_date null so this index does not block them.
  daily_date date
);
create unique index if not exists game_sessions_one_scored_daily
  on public.game_sessions (user_id, daily_date)
  where mode = 'daily' and daily_date is not null and status in ('active','completed');
create index if not exists game_sessions_user_started_idx
  on public.game_sessions (user_id, started_at desc);

create table if not exists public.attempts (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.game_sessions (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  person_id text not null references public.people (id) on delete restrict,
  claimed_know boolean not null,
  picked_name text,
  outcome text not null check (outcome in ('yes-correct','yes-wrong','no')),
  is_first_attempt boolean not null default false,
  score_delta integer not null default 0,
  xp_delta integer not null default 0,
  coins_delta integer not null default 0,
  hearts_delta integer not null default 0,
  idempotency_key text not null,
  created_at timestamptz not null default now(),
  unique (user_id, idempotency_key),
  unique (session_id, person_id)
);
create unique index if not exists attempts_one_first_per_person
  on public.attempts (user_id, person_id) where is_first_attempt;
create index if not exists attempts_person_first_idx
  on public.attempts (person_id) where is_first_attempt;
create index if not exists attempts_user_created_idx
  on public.attempts (user_id, created_at desc);

create table if not exists public.weekly_scores (
  user_id uuid not null references auth.users (id) on delete cascade,
  week_start_date date not null,
  xp integer not null default 0 check (xp >= 0),
  score integer not null default 0 check (score >= 0),
  rounds integer not null default 0 check (rounds >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, week_start_date)
);
create index if not exists weekly_scores_week_xp_idx
  on public.weekly_scores (week_start_date, xp desc);

create table if not exists public.hint_purchases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  session_id uuid references public.game_sessions (id) on delete cascade,
  person_id text not null references public.people (id) on delete restrict,
  hint_type text not null check (hint_type in ('remove-one','first-letter')),
  cost_coins integer not null check (cost_coins >= 0),
  idempotency_key text not null,
  created_at timestamptz not null default now(),
  unique (user_id, idempotency_key)
);

create table if not exists public.user_progress (
  user_id uuid not null references auth.users (id) on delete cascade,
  pack_id text not null references public.country_packs (id) on delete cascade,
  seen_count integer not null default 0 check (seen_count >= 0),
  completed_count integer not null default 0 check (completed_count >= 0),
  best_score integer not null default 0 check (best_score >= 0),
  unlocked boolean not null default true,
  updated_at timestamptz not null default now(),
  primary key (user_id, pack_id)
);

-- ---------------------------------------------------------------- triggers
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
revoke execute on function public.set_updated_at() from public, anon, authenticated;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();
drop trigger if exists country_packs_set_updated_at on public.country_packs;
create trigger country_packs_set_updated_at before update on public.country_packs
  for each row execute function public.set_updated_at();
drop trigger if exists people_set_updated_at on public.people;
create trigger people_set_updated_at before update on public.people
  for each row execute function public.set_updated_at();
drop trigger if exists weekly_scores_set_updated_at on public.weekly_scores;
create trigger weekly_scores_set_updated_at before update on public.weekly_scores
  for each row execute function public.set_updated_at();
drop trigger if exists user_progress_set_updated_at on public.user_progress;
create trigger user_progress_set_updated_at before update on public.user_progress
  for each row execute function public.set_updated_at();

-- Fresh server profile on sign-up; display name/avatar from provider metadata.
-- Username/country/age stay null until onboarding (Google cannot supply them).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (user_id, display_name, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture')
  )
  on conflict (user_id) do nothing;
  return new;
end;
$$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Backfill anyone who signed up before this migration ran.
insert into public.profiles (user_id, display_name, avatar_url)
select
  u.id,
  coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name'),
  coalesce(u.raw_user_meta_data ->> 'avatar_url', u.raw_user_meta_data ->> 'picture')
from auth.users u
on conflict (user_id) do nothing;

-- ---------------------------------------------------------------- RPCs
-- All RPCs: security definer, pinned search_path, identity from auth.uid()
-- only (never a client-passed user id), execute revoked from public/anon.
create or replace function public.complete_onboarding(
  p_username text,
  p_country_code text,
  p_age_group text
)
returns public.profiles
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_username text := lower(trim(coalesce(p_username, '')));
  v_country text := upper(trim(coalesce(p_country_code, '')));
  v_profile public.profiles;
begin
  if v_user_id is null then
    raise exception 'AUTH_REQUIRED: sign in first' using errcode = '28000';
  end if;
  if v_username !~ '^[a-z0-9_]{3,20}$' then
    raise exception 'INVALID_USERNAME: 3-20 chars, lowercase letters, numbers, underscore'
      using errcode = '22023';
  end if;
  if v_country !~ '^[A-Z]{2}$' then
    raise exception 'INVALID_COUNTRY: two-letter country code required' using errcode = '22023';
  end if;
  if p_age_group not in ('13-17','18-24','25-34','35-44','45+') then
    raise exception 'INVALID_AGE_GROUP' using errcode = '22023';
  end if;

  insert into public.profiles (user_id) values (v_user_id)
  on conflict (user_id) do nothing;

  select * into v_profile from public.profiles where user_id = v_user_id;

  -- Already onboarded: same values again = safe retry (app may have missed
  -- the first response); different values cannot change the profile here.
  if v_profile.onboarded_at is not null then
    if v_profile.username = v_username
       and v_profile.country_code = v_country
       and v_profile.age_group = p_age_group then
      return v_profile;
    end if;
    raise exception 'ALREADY_ONBOARDED: profile details cannot be changed here'
      using errcode = 'P0001';
  end if;

  begin
    update public.profiles
    set username = v_username,
        country_code = v_country,
        age_group = p_age_group,
        onboarded_at = now()
    where user_id = v_user_id
    returning * into v_profile;
  exception when unique_violation then
    raise exception 'USERNAME_TAKEN: that username is already in use' using errcode = '23505';
  end;

  return v_profile;
end;
$$;
revoke execute on function public.complete_onboarding(text, text, text) from public, anon;
grant execute on function public.complete_onboarding(text, text, text) to authenticated;

-- Hearts refill on server time, remainder-preserving (matches Phase 3 rules):
-- 1 heart per 30 minutes, max 3, losing another heart does not reset timer.
create or replace function public.refill_hearts()
returns table (hearts integer, next_refill_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_hearts integer;
  v_updated timestamptz;
  v_now timestamptz := now();
  v_add integer;
begin
  if v_user_id is null then
    raise exception 'AUTH_REQUIRED: sign in first' using errcode = '28000';
  end if;

  insert into public.profiles (user_id) values (v_user_id)
  on conflict (user_id) do nothing;

  select p.hearts, p.hearts_updated_at into v_hearts, v_updated
  from public.profiles p where p.user_id = v_user_id for update;

  if v_hearts >= 3 then
    update public.profiles set hearts_updated_at = v_now where user_id = v_user_id;
    return query select 3, null::timestamptz;
    return;
  end if;

  v_add := floor(extract(epoch from (v_now - v_updated)) / 1800)::integer;
  if v_add > 0 then
    v_hearts := least(3, v_hearts + v_add);
    if v_hearts >= 3 then
      v_updated := v_now;
    else
      v_updated := v_updated + make_interval(secs => v_add * 1800);
    end if;
    update public.profiles
    set hearts = v_hearts, hearts_updated_at = v_updated
    where user_id = v_user_id;
  end if;

  return query select v_hearts,
    case when v_hearts >= 3 then null::timestamptz
         else v_updated + interval '30 minutes' end;
end;
$$;
revoke execute on function public.refill_hearts() from public, anon;
grant execute on function public.refill_hearts() to authenticated;

create or replace function public.get_my_profile()
returns public.profiles
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_profile public.profiles;
begin
  if v_user_id is null then
    raise exception 'AUTH_REQUIRED: sign in first' using errcode = '28000';
  end if;
  perform public.refill_hearts();
  select * into v_profile from public.profiles where user_id = v_user_id;
  return v_profile;
end;
$$;
revoke execute on function public.get_my_profile() from public, anon;
grant execute on function public.get_my_profile() to authenticated;

-- Deletes the caller's own auth user; profiles/gameplay rows cascade.
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'AUTH_REQUIRED: sign in first' using errcode = '28000';
  end if;
  delete from auth.users where id = v_user_id;
end;
$$;
revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- ---------------------------------------------------------------- views
-- Views run as owner and intentionally expose only public-safe fields:
-- leaderboard views are username-only (no Google display_name/avatar_url,
-- no email, no age group) so 13-17 profiles are not identifiable.
-- Grant select to authenticated only.
create or replace view public.face_stats as
select
  person_id,
  count(*)::integer as sample_size,
  (count(*) filter (where claimed_know))::numeric / count(*) as recognition_rate,
  (count(*) filter (where outcome = 'yes-correct'))::numeric / count(*) as name_rate,
  (count(*) filter (where outcome = 'yes-wrong'))::numeric / count(*) as face_only_rate
from public.attempts
where is_first_attempt
group by person_id;

-- DROP first: CREATE OR REPLACE VIEW cannot remove columns, and re-pasting
-- over the earlier version must drop display_name/avatar_url.
drop view if exists public.leaderboard_weekly;
create view public.leaderboard_weekly as
select
  row_number() over (order by ws.xp desc, ws.updated_at asc) as rank,
  p.username,
  p.country_code,
  ws.xp as weekly_xp,
  ws.score as weekly_score,
  ws.week_start_date
from public.weekly_scores ws
join public.profiles p on p.user_id = ws.user_id
where ws.week_start_date = date_trunc('week', now() at time zone 'utc')::date
  and p.onboarded_at is not null;

drop view if exists public.leaderboard_country;
create view public.leaderboard_country as
select
  row_number() over (
    partition by p.country_code order by ws.xp desc, ws.updated_at asc
  ) as rank,
  p.username,
  p.country_code,
  ws.xp as weekly_xp,
  ws.score as weekly_score,
  ws.week_start_date
from public.weekly_scores ws
join public.profiles p on p.user_id = ws.user_id
where ws.week_start_date = date_trunc('week', now() at time zone 'utc')::date
  and p.onboarded_at is not null;

revoke all on public.face_stats from public, anon;
revoke all on public.leaderboard_weekly from public, anon;
revoke all on public.leaderboard_country from public, anon;
grant select on public.face_stats to authenticated;
grant select on public.leaderboard_weekly to authenticated;
grant select on public.leaderboard_country to authenticated;

-- ---------------------------------------------------------------- RLS
alter table public.profiles enable row level security;
alter table public.country_packs enable row level security;
alter table public.people enable row level security;
alter table public.pack_people enable row level security;
alter table public.game_sessions enable row level security;
alter table public.attempts enable row level security;
alter table public.weekly_scores enable row level security;
alter table public.hint_purchases enable row level security;
alter table public.user_progress enable row level security;

revoke all on public.profiles, public.country_packs, public.people,
  public.pack_people, public.game_sessions, public.attempts,
  public.weekly_scores, public.hint_purchases, public.user_progress
  from public, anon;
grant select on public.profiles, public.country_packs, public.people,
  public.pack_people, public.game_sessions, public.attempts,
  public.weekly_scores, public.hint_purchases, public.user_progress
  to authenticated;
-- No direct insert/update/delete grants: writes go through RPCs only,
-- so clients can never set their own XP/coins/hearts.

drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists country_packs_select_active on public.country_packs;
create policy country_packs_select_active on public.country_packs
  for select to authenticated using (is_active);

drop policy if exists people_select_active on public.people;
create policy people_select_active on public.people
  for select to authenticated using (is_active);

drop policy if exists pack_people_select_all on public.pack_people;
create policy pack_people_select_all on public.pack_people
  for select to authenticated using (true);

drop policy if exists game_sessions_select_own on public.game_sessions;
create policy game_sessions_select_own on public.game_sessions
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists attempts_select_own on public.attempts;
create policy attempts_select_own on public.attempts
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists weekly_scores_select_own on public.weekly_scores;
create policy weekly_scores_select_own on public.weekly_scores
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists hint_purchases_select_own on public.hint_purchases;
create policy hint_purchases_select_own on public.hint_purchases
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists user_progress_select_own on public.user_progress;
create policy user_progress_select_own on public.user_progress
  for select to authenticated using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------- storage
insert into storage.buckets (id, name, public)
values ('people-images', 'people-images', true)
on conflict (id) do update set public = true;

drop policy if exists people_images_public_read on storage.objects;
create policy people_images_public_read on storage.objects
  for select to public using (bucket_id = 'people-images');
-- No client insert/update/delete policies: uploads via dashboard/service only.

-- ---------------------------------------------------------------- seed
insert into public.country_packs (id, name, country_code, flag_emoji, sort_order, is_active)
values
  ('sri-lanka', 'Sri Lanka', 'LK', '🇱🇰', 1, true),
  ('japan', 'Japan', 'JP', '🇯🇵', 2, true),
  ('brazil', 'Brazil', 'BR', '🇧🇷', 3, true),
  ('italy', 'Italy', 'IT', '🇮🇹', 4, true),
  ('egypt', 'Egypt', 'EG', '🇪🇬', 5, true),
  ('mexico', 'Mexico', 'MX', '🇲🇽', 6, true),
  ('france', 'France', 'FR', '🇫🇷', 7, true),
  ('kenya', 'Kenya', 'KE', '🇰🇪', 8, true),
  -- India/USA packs exist for the seeded faces but stay inactive until
  -- real per-country decks land (Home still shows the 8 packs above).
  ('india', 'India', 'IN', '🇮🇳', 9, false),
  ('usa', 'USA', 'US', '🇺🇸', 10, false)
on conflict (id) do update set
  name = excluded.name, country_code = excluded.country_code,
  flag_emoji = excluded.flag_emoji, sort_order = excluded.sort_order,
  is_active = excluded.is_active;

-- The 10 Phase 2/3 mock faces. image_url stays null until photos are
-- licence-cleared; licence/credit fields must be filled before launch.
insert into public.people
  (id, name, country_code, country_name, category, hint, distractors, difficulty)
values
  ('hayao-miyazaki', 'Hayao Miyazaki', 'JP', 'Japan', 'cinema',
   'Founded Studio Ghibli, Spirited Away',
   array['Akira Kurosawa', 'Makoto Shinkai'], 2),
  ('naomi-osaka', 'Naomi Osaka', 'JP', 'Japan', 'sport',
   '4x Grand Slam champion',
   array['Rikako Ikee', 'Ayumi Hamasaki'], 1),
  ('pele', 'Pelé', 'BR', 'Brazil', 'sport',
   '3x World Cup winner, 1,281 goals',
   array['Neymar', 'Ronaldinho'], 1),
  ('cleopatra', 'Cleopatra', 'EG', 'Egypt', 'public-life',
   'Last active ruler of the Ptolemaic Kingdom',
   array['Nefertiti', 'Hatshepsut'], 3),
  ('marie-curie', 'Marie Curie', 'FR', 'France', 'other',
   'Two Nobel Prizes, polonium',
   array['Simone de Beauvoir', 'Coco Chanel'], 2),
  ('beyonce', 'Beyoncé', 'US', 'USA', 'music',
   'Destiny''s Child, 32 Grammys',
   array['Rihanna', 'Taylor Swift'], 1),
  ('leonardo-da-vinci', 'Leonardo da Vinci', 'IT', 'Italy', 'other',
   'Mona Lisa, Vitruvian Man',
   array['Michelangelo', 'Raphael'], 2),
  ('wangari-maathai', 'Wangari Maathai', 'KE', 'Kenya', 'public-life',
   'Nobel Peace Prize, Green Belt Movement',
   array['Lupita Nyong''o', 'Eliud Kipchoge'], 3),
  ('frida-kahlo', 'Frida Kahlo', 'MX', 'Mexico', 'other',
   'Self-portraits, Casa Azul',
   array['Salma Hayek', 'Diego Rivera'], 2),
  ('ar-rahman', 'A.R. Rahman', 'IN', 'India', 'music',
   'Slumdog Millionaire Oscar winner',
   array['Zakir Hussain', 'Ravi Shankar'], 2)
on conflict (id) do update set
  name = excluded.name, country_code = excluded.country_code,
  country_name = excluded.country_name, category = excluded.category,
  hint = excluded.hint, distractors = excluded.distractors,
  difficulty = excluded.difficulty;

insert into public.pack_people (pack_id, person_id, sort_order)
select cp.id, pe.id, 0
from public.people pe
join public.country_packs cp on cp.country_code = pe.country_code
on conflict (pack_id, person_id) do nothing;
