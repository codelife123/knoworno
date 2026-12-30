-- KnowOrNo Phase 4B: server gameplay, stats and leaderboard.
-- Paste once into Supabase Dashboard -> SQL Editor -> Run, AFTER the
-- Phase 4A migration. Idempotent where practical / safe to re-run.
-- No service-role/secret values belong here.
--
-- Rules enforced here (client never sends XP/coins/hearts):
--   Yes+correct +100 score/+50 XP/+10 coins; Yes+wrong 0/-1 heart;
--   No +10 score. Hearts max 3, refill 1/30min on server time.
--   Paid hints 50 coins each, once per face per round.
--   Stats from first attempts only, shown by client at 30+ sample.
--   Daily: UTC date, same deck/order for everyone, first completion
--   scored, replays practice-only (no XP/coins/heart loss, no paid hints).
-- Initials placeholders are sent for the current card design; they are a
-- visual hint only and no separate correct_name field is sent pre-answer.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- schema
alter table public.profiles
  add column if not exists last_mock_ad_at timestamptz;

alter table public.game_sessions
  add column if not exists is_practice boolean not null default false,
  add column if not exists recognized_count integer not null default 0
    check (recognized_count >= 0),
  add column if not exists answered_count integer not null default 0
    check (answered_count >= 0);

alter table public.attempts
  add column if not exists result_snapshot jsonb;

alter table public.hint_purchases
  add column if not exists result_snapshot jsonb;

create table if not exists public.session_people (
  session_id uuid not null references public.game_sessions (id) on delete cascade,
  person_id text not null references public.people (id) on delete restrict,
  position integer not null check (position >= 1),
  options text[] not null check (cardinality(options) = 3),
  answered_at timestamptz,
  primary key (session_id, person_id),
  unique (session_id, position)
);
create index if not exists session_people_session_position_idx
  on public.session_people (session_id, position);

create unique index if not exists hint_purchases_once_per_face
  on public.hint_purchases (session_id, person_id, hint_type)
  where session_id is not null;

alter table public.session_people enable row level security;
revoke all on public.session_people from public, anon;
grant select on public.session_people to authenticated;
drop policy if exists session_people_select_own on public.session_people;
create policy session_people_select_own on public.session_people
  for select to authenticated using (
    exists (
      select 1 from public.game_sessions gs
      where gs.id = session_id and gs.user_id = (select auth.uid())
    )
  );
-- No direct insert/update/delete grants anywhere: RPCs only.

-- ---------------------------------------------------------------- helpers
-- Internal helpers: security definer, pinned search_path, no client execute.
create or replace function public._knoworno_week_start(p_at timestamptz default now())
returns date
language sql
stable
set search_path = ''
as $$
  select date_trunc('week', p_at at time zone 'utc')::date;
$$;
revoke execute on function public._knoworno_week_start(timestamptz)
  from public, anon, authenticated;

create or replace function public._knoworno_initials(p_name text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_words text[];
begin
  v_words := regexp_split_to_array(trim(p_name), '\s+');
  if coalesce(array_length(v_words, 1), 0) >= 2 then
    return upper(left(v_words[1], 1) || left(v_words[2], 1));
  end if;
  return upper(left(trim(p_name), 2));
end;
$$;
revoke execute on function public._knoworno_initials(text)
  from public, anon, authenticated;

-- Refill hearts (server time, remainder-preserving) and sync weekly_xp
-- to the current UTC week. Caller must already hold / will take row lock
-- via the update; returns the fresh profile.
create or replace function public._knoworno_normalize_profile(p_user_id uuid)
returns public.profiles
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile public.profiles;
  v_now timestamptz := now();
  v_add integer;
  v_week date := public._knoworno_week_start(v_now);
  v_weekly integer;
begin
  insert into public.profiles (user_id) values (p_user_id)
  on conflict (user_id) do nothing;

  select * into v_profile from public.profiles
  where user_id = p_user_id for update;

  if v_profile.hearts >= 3 then
    v_profile.hearts := 3;
    v_profile.hearts_updated_at := v_now;
  else
    v_add := floor(extract(epoch from (v_now - v_profile.hearts_updated_at)) / 1800)::integer;
    if v_add > 0 then
      v_profile.hearts := least(3, v_profile.hearts + v_add);
      if v_profile.hearts >= 3 then
        v_profile.hearts_updated_at := v_now;
      else
        v_profile.hearts_updated_at :=
          v_profile.hearts_updated_at + make_interval(secs => v_add * 1800);
      end if;
    end if;
  end if;

  select coalesce(ws.xp, 0) into v_weekly
  from (select 1) one
  left join public.weekly_scores ws
    on ws.user_id = p_user_id and ws.week_start_date = v_week;
  v_profile.weekly_xp := coalesce(v_weekly, 0);
  v_profile.week_start_date := v_week;

  update public.profiles
  set hearts = v_profile.hearts,
      hearts_updated_at = v_profile.hearts_updated_at,
      weekly_xp = v_profile.weekly_xp,
      week_start_date = v_profile.week_start_date
  where user_id = p_user_id
  returning * into v_profile;

  return v_profile;
end;
$$;
revoke execute on function public._knoworno_normalize_profile(uuid)
  from public, anon, authenticated;

create or replace function public._knoworno_require_onboarded(p_user_id uuid)
returns public.profiles
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile public.profiles;
begin
  if p_user_id is null then
    raise exception 'AUTH_REQUIRED: sign in first' using errcode = '28000';
  end if;
  v_profile := public._knoworno_normalize_profile(p_user_id);
  if v_profile.onboarded_at is null then
    raise exception 'ONBOARDING_REQUIRED: finish onboarding first'
      using errcode = 'P0001';
  end if;
  return v_profile;
end;
$$;
revoke execute on function public._knoworno_require_onboarded(uuid)
  from public, anon, authenticated;

create or replace function public._knoworno_profile_json(p_profile public.profiles)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select to_jsonb(p_profile) || jsonb_build_object(
    'next_refill_at',
    case when p_profile.hearts >= 3 then null
         else p_profile.hearts_updated_at + interval '30 minutes' end,
    'server_now', now()
  );
$$;
revoke execute on function public._knoworno_profile_json(public.profiles)
  from public, anon, authenticated;

create or replace function public._knoworno_face_stats_json(
  p_person_id text,
  p_country_code text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_global record;
  v_country record;
begin
  select
    count(*)::integer as sample_size,
    count(*) filter (where a.claimed_know)::integer as recognized,
    count(*) filter (where a.outcome = 'yes-correct')::integer as named,
    count(*) filter (where a.outcome = 'yes-wrong')::integer as face_only
  into v_global
  from public.attempts a
  where a.person_id = p_person_id and a.is_first_attempt;

  select
    count(*)::integer as sample_size,
    count(*) filter (where a.claimed_know)::integer as recognized,
    count(*) filter (where a.outcome = 'yes-correct')::integer as named,
    count(*) filter (where a.outcome = 'yes-wrong')::integer as face_only
  into v_country
  from public.attempts a
  join public.profiles p on p.user_id = a.user_id
  where a.person_id = p_person_id and a.is_first_attempt
    and p.country_code = p_country_code;

  return jsonb_build_object(
    'person_id', p_person_id,
    'min_sample_size', 30,
    'global', jsonb_build_object(
      'sample_size', v_global.sample_size,
      'recognition_rate', case when v_global.sample_size >= 30
        then v_global.recognized::numeric / v_global.sample_size end,
      'name_rate', case when v_global.sample_size >= 30
        then v_global.named::numeric / v_global.sample_size end,
      'face_only_rate', case when v_global.sample_size >= 30
        then v_global.face_only::numeric / v_global.sample_size end
    ),
    'country', jsonb_build_object(
      'country_code', p_country_code,
      'sample_size', v_country.sample_size,
      'recognition_rate', case when v_country.sample_size >= 30
        then v_country.recognized::numeric / v_country.sample_size end,
      'name_rate', case when v_country.sample_size >= 30
        then v_country.named::numeric / v_country.sample_size end,
      'face_only_rate', case when v_country.sample_size >= 30
        then v_country.face_only::numeric / v_country.sample_size end
    )
  );
end;
$$;
revoke execute on function public._knoworno_face_stats_json(text, text)
  from public, anon, authenticated;

create or replace function public._knoworno_session_json(p_session_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session public.game_sessions;
  v_faces jsonb;
begin
  select * into v_session from public.game_sessions where id = p_session_id;
  if not found then
    raise exception 'SESSION_NOT_FOUND' using errcode = 'P0002';
  end if;

  select coalesce(jsonb_agg(face order by face_position), '[]'::jsonb)
  into v_faces
  from (
    select
      sp.position as face_position,
      jsonb_build_object(
        'person_id', pe.id,
        'position', sp.position,
        'initials', public._knoworno_initials(pe.name),
        'country_code', pe.country_code,
        'country_name', pe.country_name,
        'category', pe.category,
        'hint', pe.hint,
        'image_url', pe.image_url,
        'options', to_jsonb(sp.options),
        'answered', sp.answered_at is not null
      ) as face
    from public.session_people sp
    join public.people pe on pe.id = sp.person_id
    where sp.session_id = p_session_id
  ) ordered_faces;

  return jsonb_build_object(
    'session_id', v_session.id,
    'mode', v_session.mode,
    'pack_id', v_session.pack_id,
    'status', v_session.status,
    'is_practice', v_session.is_practice,
    'daily_date', v_session.daily_date,
    'score', v_session.score,
    'correct_count', v_session.correct_count,
    'recognized_count', v_session.recognized_count,
    'answered_count', v_session.answered_count,
    'xp_earned', v_session.xp_earned,
    'coins_earned', v_session.coins_earned,
    'total_faces', jsonb_array_length(v_faces),
    'faces', v_faces
  );
end;
$$;
revoke execute on function public._knoworno_session_json(uuid)
  from public, anon, authenticated;

-- ---------------------------------------------------------------- profile
-- Replace 4A get_my_profile: also normalizes weekly XP to current UTC week.
create or replace function public.get_my_profile()
returns public.profiles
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
  return public._knoworno_normalize_profile(v_user_id);
end;
$$;
revoke execute on function public.get_my_profile() from public, anon;
grant execute on function public.get_my_profile() to authenticated;

create or replace function public.get_home_state()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_profile public.profiles;
  v_packs jsonb;
  v_daily jsonb;
  v_today date := (now() at time zone 'utc')::date;
begin
  v_profile := public._knoworno_require_onboarded(v_user_id);

  select coalesce(jsonb_agg(pack order by pack_sort), '[]'::jsonb)
  into v_packs
  from (
    select
      cp.sort_order as pack_sort,
      jsonb_build_object(
        'pack_id', cp.id,
        'name', cp.name,
        'country_code', cp.country_code,
        'flag_emoji', cp.flag_emoji,
        'people_count', counts.people_count,
        'seen_count', counts.seen_count,
        'playable', counts.people_count >= 5,
        'progress', case when counts.people_count = 0 then 0
          else counts.seen_count::numeric / counts.people_count end
      ) as pack
    from public.country_packs cp
    cross join lateral (
      select
        count(distinct pp.person_id)::integer as people_count,
        count(distinct a.person_id)::integer as seen_count
      from public.pack_people pp
      join public.people pe on pe.id = pp.person_id and pe.is_active
      left join public.attempts a
        on a.person_id = pp.person_id
       and a.user_id = v_user_id
       and a.is_first_attempt
      where pp.pack_id = cp.id
    ) counts
    where cp.is_active
  ) ordered_packs;

  select jsonb_build_object(
    'daily_date', v_today,
    'scored_status', (
      select gs.status from public.game_sessions gs
      where gs.user_id = v_user_id and gs.mode = 'daily'
        and gs.daily_date = v_today and not gs.is_practice
        and gs.status in ('active', 'completed')
      order by gs.started_at desc limit 1
    ),
    'practice_available', exists (
      select 1 from public.game_sessions gs
      where gs.user_id = v_user_id and gs.mode = 'daily'
        and gs.daily_date = v_today and not gs.is_practice
        and gs.status = 'completed'
    )
  ) into v_daily;

  return jsonb_build_object(
    'profile', public._knoworno_profile_json(v_profile),
    'packs', v_packs,
    'daily', v_daily,
    'server_now', now()
  );
end;
$$;
revoke execute on function public.get_home_state() from public, anon;
grant execute on function public.get_home_state() to authenticated;

-- ---------------------------------------------------------------- rounds
create or replace function public.start_round(
  p_mode text,
  p_pack_id text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_profile public.profiles;
  v_mode text := lower(trim(coalesce(p_mode, '')));
  v_pack public.country_packs;
  v_session public.game_sessions;
  v_today date := (now() at time zone 'utc')::date;
  v_is_practice boolean := false;
  v_people_count integer;
  v_deck text[];
begin
  v_profile := public._knoworno_require_onboarded(v_user_id);

  if v_mode not in ('tour', 'daily', 'country') then
    raise exception 'INVALID_MODE: tour, daily or country' using errcode = '22023';
  end if;

  if v_mode = 'country' then
    select * into v_pack from public.country_packs cp
    where cp.is_active
      and (cp.id = p_pack_id or cp.country_code = upper(trim(coalesce(p_pack_id, ''))))
    order by cp.sort_order
    limit 1;
    if not found then
      raise exception 'PACK_NOT_FOUND' using errcode = 'P0002';
    end if;
    select count(*)::integer into v_people_count
    from public.pack_people pp
    join public.people pe on pe.id = pp.person_id and pe.is_active
    where pp.pack_id = v_pack.id;
    if v_people_count < 5 then
      raise exception 'PACK_COMING_SOON: this pack needs at least 5 faces'
        using errcode = 'P0001';
    end if;
  end if;

  -- Resume an active round instead of rerolling the deck. Daily scored
  -- resumes until completed; only then do practice replays start.
  if v_mode = 'daily' then
    select * into v_session from public.game_sessions gs
    where gs.user_id = v_user_id and gs.mode = 'daily'
      and gs.status = 'active'
      and ((not gs.is_practice and gs.daily_date = v_today)
        or (gs.is_practice and gs.started_at >= v_today::timestamp at time zone 'utc'))
    order by gs.is_practice asc, gs.started_at desc
    limit 1;
    if found then
      return jsonb_build_object(
        'round', public._knoworno_session_json(v_session.id),
        'profile', public._knoworno_profile_json(v_profile)
      );
    end if;
    v_is_practice := exists (
      select 1 from public.game_sessions gs
      where gs.user_id = v_user_id and gs.mode = 'daily'
        and gs.daily_date = v_today and not gs.is_practice
        and gs.status = 'completed'
    );
  else
    select * into v_session from public.game_sessions gs
    where gs.user_id = v_user_id and gs.mode = v_mode
      and gs.status = 'active'
      and ((v_mode = 'tour' and gs.pack_id is null)
        or (v_mode = 'country' and gs.pack_id = v_pack.id))
    order by gs.started_at desc
    limit 1;
    if found then
      if v_profile.hearts <= 0 then
        raise exception 'OUT_OF_HEARTS: wait for refill or watch an ad'
          using errcode = 'P0001';
      end if;
      return jsonb_build_object(
        'round', public._knoworno_session_json(v_session.id),
        'profile', public._knoworno_profile_json(v_profile)
      );
    end if;
  end if;

  if not v_is_practice and v_profile.hearts <= 0 then
    raise exception 'OUT_OF_HEARTS: wait for refill or watch an ad'
      using errcode = 'P0001';
  end if;

  if v_mode = 'country' then
    select array_agg(id order by random()) into v_deck
    from (
      select pe.id from public.pack_people pp
      join public.people pe on pe.id = pp.person_id and pe.is_active
      where pp.pack_id = v_pack.id
      order by random()
      limit 10
    ) picked;
  elsif v_mode = 'daily' then
    -- Same deck and order for everyone on the UTC date.
    select array_agg(id order by md5(v_today::text || ':' || id)) into v_deck
    from (
      select pe.id from public.people pe where pe.is_active
      order by md5(v_today::text || ':' || pe.id)
      limit 10
    ) picked;
  else
    select array_agg(id order by random()) into v_deck
    from (
      select pe.id from public.people pe where pe.is_active
      order by random()
      limit 10
    ) picked;
  end if;

  if coalesce(array_length(v_deck, 1), 0) = 0 then
    raise exception 'NO_FACES_AVAILABLE' using errcode = 'P0001';
  end if;
  if v_mode in ('tour', 'daily') and array_length(v_deck, 1) < 10 then
    raise exception 'NO_FACES_AVAILABLE: need 10 active faces'
      using errcode = 'P0001';
  end if;

  insert into public.game_sessions (user_id, mode, pack_id, is_practice, daily_date)
  values (
    v_user_id,
    v_mode,
    case when v_mode = 'country' then v_pack.id end,
    v_is_practice,
    case when v_mode = 'daily' and not v_is_practice then v_today end
  )
  returning * into v_session;

  insert into public.session_people (session_id, person_id, position, options)
  select
    v_session.id,
    deck.person_id,
    deck.position,
    (
      select array_agg(option_name order by
        case when v_mode = 'daily'
          then md5(v_today::text || ':' || deck.person_id || ':' || option_name)
          else md5(random()::text || ':' || option_name)
        end)
      from unnest(array[pe.name] || pe.distractors) as option_name
    )
  from unnest(v_deck) with ordinality as deck(person_id, position)
  join public.people pe on pe.id = deck.person_id;

  return jsonb_build_object(
    'round', public._knoworno_session_json(v_session.id),
    'profile', public._knoworno_profile_json(v_profile)
  );
end;
$$;
revoke execute on function public.start_round(text, text) from public, anon;
grant execute on function public.start_round(text, text) to authenticated;

create or replace function public.apply_game_result(
  p_session_id uuid,
  p_person_id text,
  p_claimed_know boolean,
  p_picked_name text,
  p_idempotency_key text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_profile public.profiles;
  v_session public.game_sessions;
  v_person public.people;
  v_deck public.session_people;
  v_existing public.attempts;
  v_key text := trim(coalesce(p_idempotency_key, ''));
  v_outcome text;
  v_score integer := 0;
  v_xp integer := 0;
  v_coins integer := 0;
  v_hearts_delta integer := 0;
  v_is_first boolean := false;
  v_week date := public._knoworno_week_start(now());
  v_result jsonb;
begin
  v_profile := public._knoworno_require_onboarded(v_user_id);
  if length(v_key) < 8 or length(v_key) > 128 then
    raise exception 'INVALID_IDEMPOTENCY_KEY' using errcode = '22023';
  end if;

  -- Idempotent retry: return the original snapshot, never re-apply.
  select * into v_existing from public.attempts a
  where a.user_id = v_user_id and a.idempotency_key = v_key;
  if found then
    if v_existing.session_id <> p_session_id
       or v_existing.person_id <> p_person_id
       or v_existing.claimed_know <> p_claimed_know
       or v_existing.picked_name is distinct from p_picked_name then
      raise exception 'IDEMPOTENCY_CONFLICT' using errcode = 'P0001';
    end if;
    if v_existing.result_snapshot is not null then
      return v_existing.result_snapshot;
    end if;
  end if;

  select * into v_session from public.game_sessions gs
  where gs.id = p_session_id and gs.user_id = v_user_id
  for update;
  if not found then
    raise exception 'SESSION_NOT_FOUND' using errcode = 'P0002';
  end if;
  if v_session.status <> 'active' then
    raise exception 'SESSION_NOT_ACTIVE' using errcode = 'P0001';
  end if;

  select * into v_deck from public.session_people sp
  where sp.session_id = p_session_id and sp.person_id = p_person_id
  for update;
  if not found then
    raise exception 'FACE_NOT_IN_ROUND' using errcode = 'P0001';
  end if;
  if v_deck.answered_at is not null then
    raise exception 'ALREADY_ANSWERED' using errcode = 'P0001';
  end if;

  select * into v_person from public.people pe where pe.id = p_person_id;

  if p_claimed_know then
    if p_picked_name is null or not (p_picked_name = any (v_deck.options)) then
      raise exception 'INVALID_PICK: pick one of the three names'
        using errcode = '22023';
    end if;
  elsif p_picked_name is not null then
    raise exception 'INVALID_PICK: No answers carry no picked name'
      using errcode = '22023';
  end if;

  if not v_session.is_practice and v_profile.hearts <= 0 then
    raise exception 'OUT_OF_HEARTS: wait for refill or watch an ad'
      using errcode = 'P0001';
  end if;

  v_outcome := case
    when not p_claimed_know then 'no'
    when p_picked_name = v_person.name then 'yes-correct'
    else 'yes-wrong'
  end;
  v_score := case v_outcome when 'yes-correct' then 100 when 'no' then 10 else 0 end;
  if not v_session.is_practice then
    v_xp := case when v_outcome = 'yes-correct' then 50 else 0 end;
    v_coins := case when v_outcome = 'yes-correct' then 10 else 0 end;
    v_hearts_delta := case when v_outcome = 'yes-wrong' then -1 else 0 end;
    v_is_first := not exists (
      select 1 from public.attempts a
      where a.user_id = v_user_id and a.person_id = p_person_id
        and a.is_first_attempt
    );
  end if;

  insert into public.attempts (
    session_id, user_id, person_id, claimed_know, picked_name, outcome,
    is_first_attempt, score_delta, xp_delta, coins_delta, hearts_delta,
    idempotency_key
  ) values (
    p_session_id, v_user_id, p_person_id, p_claimed_know, p_picked_name,
    v_outcome, v_is_first, v_score, v_xp, v_coins, v_hearts_delta, v_key
  );

  update public.session_people
  set answered_at = now()
  where session_id = p_session_id and person_id = p_person_id;

  update public.game_sessions
  set score = score + v_score,
      correct_count = correct_count + case when v_outcome = 'yes-correct' then 1 else 0 end,
      recognized_count = recognized_count + case when p_claimed_know then 1 else 0 end,
      answered_count = answered_count + 1,
      xp_earned = xp_earned + v_xp,
      coins_earned = coins_earned + v_coins
  where id = p_session_id
  returning * into v_session;

  if not v_session.is_practice then
    update public.profiles
    set xp = xp + v_xp,
        coins = coins + v_coins,
        hearts = greatest(0, hearts + v_hearts_delta),
        hearts_updated_at = case
          when v_hearts_delta < 0 and hearts >= 3 then now()
          else hearts_updated_at
        end,
        total_score = total_score + v_score
    where user_id = v_user_id
    returning * into v_profile;

    if v_xp > 0 or v_score > 0 then
      insert into public.weekly_scores (user_id, week_start_date, xp, score)
      values (v_user_id, v_week, v_xp, v_score)
      on conflict (user_id, week_start_date) do update
      set xp = public.weekly_scores.xp + excluded.xp,
          score = public.weekly_scores.score + excluded.score;
    end if;
    v_profile := public._knoworno_normalize_profile(v_user_id);

    -- Real pack progress: distinct first-attempt faces per pack.
    insert into public.user_progress (user_id, pack_id, seen_count)
    select v_user_id, pp.pack_id, (
      select count(distinct a.person_id)::integer
      from public.pack_people pp2
      join public.attempts a
        on a.person_id = pp2.person_id
       and a.user_id = v_user_id and a.is_first_attempt
      where pp2.pack_id = pp.pack_id
    )
    from public.pack_people pp
    where pp.person_id = p_person_id
    on conflict (user_id, pack_id) do update
    set seen_count = excluded.seen_count;
  end if;

  v_result := jsonb_build_object(
    'session_id', p_session_id,
    'person_id', p_person_id,
    'outcome', v_outcome,
    'correct_name', v_person.name,
    'hint', v_person.hint,
    'picked_name', p_picked_name,
    'claimed_know', p_claimed_know,
    'is_first_attempt', v_is_first,
    'is_practice', v_session.is_practice,
    'score_delta', v_score,
    'xp_delta', v_xp,
    'coins_delta', v_coins,
    'hearts_delta', v_hearts_delta,
    'profile', public._knoworno_profile_json(v_profile),
    'round', public._knoworno_session_json(p_session_id),
    'stats', public._knoworno_face_stats_json(p_person_id, v_profile.country_code)
  );

  update public.attempts
  set result_snapshot = v_result
  where user_id = v_user_id and idempotency_key = v_key;

  return v_result;
end;
$$;
revoke execute on function public.apply_game_result(uuid, text, boolean, text, text)
  from public, anon;
grant execute on function public.apply_game_result(uuid, text, boolean, text, text)
  to authenticated;

create or replace function public.purchase_hint(
  p_session_id uuid,
  p_person_id text,
  p_hint_type text,
  p_idempotency_key text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_profile public.profiles;
  v_session public.game_sessions;
  v_person public.people;
  v_deck public.session_people;
  v_existing public.hint_purchases;
  v_key text := trim(coalesce(p_idempotency_key, ''));
  v_removed text;
  v_result jsonb;
begin
  v_profile := public._knoworno_require_onboarded(v_user_id);
  if p_hint_type not in ('remove-one', 'first-letter') then
    raise exception 'INVALID_HINT_TYPE' using errcode = '22023';
  end if;
  if length(v_key) < 8 or length(v_key) > 128 then
    raise exception 'INVALID_IDEMPOTENCY_KEY' using errcode = '22023';
  end if;

  select * into v_existing from public.hint_purchases hp
  where hp.user_id = v_user_id and hp.idempotency_key = v_key;
  if found then
    if v_existing.session_id is distinct from p_session_id
       or v_existing.person_id <> p_person_id
       or v_existing.hint_type <> p_hint_type then
      raise exception 'IDEMPOTENCY_CONFLICT' using errcode = 'P0001';
    end if;
    if v_existing.result_snapshot is not null then
      return v_existing.result_snapshot;
    end if;
  end if;

  select * into v_session from public.game_sessions gs
  where gs.id = p_session_id and gs.user_id = v_user_id
  for update;
  if not found then
    raise exception 'SESSION_NOT_FOUND' using errcode = 'P0002';
  end if;
  if v_session.status <> 'active' then
    raise exception 'SESSION_NOT_ACTIVE' using errcode = 'P0001';
  end if;
  if v_session.is_practice then
    raise exception 'PRACTICE_HINTS_DISABLED: paid hints are off in practice'
      using errcode = 'P0001';
  end if;

  select * into v_deck from public.session_people sp
  where sp.session_id = p_session_id and sp.person_id = p_person_id
  for update;
  if not found then
    raise exception 'FACE_NOT_IN_ROUND' using errcode = 'P0001';
  end if;
  if v_deck.answered_at is not null then
    raise exception 'ALREADY_ANSWERED' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from public.hint_purchases hp
    where hp.session_id = p_session_id and hp.person_id = p_person_id
      and hp.hint_type = p_hint_type
  ) then
    raise exception 'HINT_ALREADY_USED' using errcode = 'P0001';
  end if;
  if v_profile.coins < 50 then
    raise exception 'INSUFFICIENT_COINS: hints cost 50 coins'
      using errcode = 'P0001';
  end if;

  select * into v_person from public.people pe where pe.id = p_person_id;
  if p_hint_type = 'remove-one' then
    select option_name into v_removed
    from unnest(v_deck.options) as option_name
    where option_name <> v_person.name
    order by random()
    limit 1;
  end if;

  update public.profiles
  set coins = coins - 50
  where user_id = v_user_id
  returning * into v_profile;

  v_result := jsonb_build_object(
    'session_id', p_session_id,
    'person_id', p_person_id,
    'hint_type', p_hint_type,
    'cost_coins', 50,
    'removed_option', v_removed,
    'first_letter', case when p_hint_type = 'first-letter'
      then left(v_person.name, 1) end,
    'profile', public._knoworno_profile_json(v_profile)
  );

  insert into public.hint_purchases (
    user_id, session_id, person_id, hint_type, cost_coins,
    idempotency_key, result_snapshot
  ) values (
    v_user_id, p_session_id, p_person_id, p_hint_type, 50, v_key, v_result
  );

  return v_result;
end;
$$;
revoke execute on function public.purchase_hint(uuid, text, text, text)
  from public, anon;
grant execute on function public.purchase_hint(uuid, text, text, text)
  to authenticated;

create or replace function public.finish_round(p_session_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_profile public.profiles;
  v_session public.game_sessions;
  v_total integer;
  v_today date := (now() at time zone 'utc')::date;
  v_week date := public._knoworno_week_start(now());
begin
  v_profile := public._knoworno_require_onboarded(v_user_id);

  select * into v_session from public.game_sessions gs
  where gs.id = p_session_id and gs.user_id = v_user_id
  for update;
  if not found then
    raise exception 'SESSION_NOT_FOUND' using errcode = 'P0002';
  end if;

  -- Idempotent: finishing twice never double-counts streak/rounds.
  if v_session.status = 'completed' then
    return jsonb_build_object(
      'round', public._knoworno_session_json(p_session_id),
      'profile', public._knoworno_profile_json(v_profile)
    );
  end if;
  if v_session.status <> 'active' then
    raise exception 'SESSION_NOT_ACTIVE' using errcode = 'P0001';
  end if;

  select count(*)::integer into v_total
  from public.session_people sp where sp.session_id = p_session_id;
  if v_session.answered_count < v_total then
    raise exception 'ROUND_INCOMPLETE: answer every face first'
      using errcode = 'P0001';
  end if;

  update public.game_sessions
  set status = 'completed', completed_at = now()
  where id = p_session_id
  returning * into v_session;

  if not v_session.is_practice then
    update public.profiles
    set streak = case
          when last_completed_date = v_today then streak
          when last_completed_date = v_today - 1 then streak + 1
          else 1
        end,
        last_completed_date = v_today,
        rounds_completed = rounds_completed + 1
    where user_id = v_user_id
    returning * into v_profile;

    insert into public.weekly_scores (user_id, week_start_date, xp, score, rounds)
    values (v_user_id, v_week, 0, 0, 1)
    on conflict (user_id, week_start_date) do update
    set rounds = public.weekly_scores.rounds + 1;

    if v_session.pack_id is not null then
      insert into public.user_progress (
        user_id, pack_id, seen_count, completed_count, best_score
      ) values (
        v_user_id, v_session.pack_id,
        (
          select count(distinct a.person_id)::integer
          from public.pack_people pp
          join public.attempts a
            on a.person_id = pp.person_id
           and a.user_id = v_user_id and a.is_first_attempt
          where pp.pack_id = v_session.pack_id
        ),
        1, v_session.score
      )
      on conflict (user_id, pack_id) do update
      set seen_count = excluded.seen_count,
          completed_count = public.user_progress.completed_count + 1,
          best_score = greatest(public.user_progress.best_score, excluded.best_score);
    end if;
    v_profile := public._knoworno_normalize_profile(v_user_id);
  end if;

  return jsonb_build_object(
    'round', public._knoworno_session_json(p_session_id),
    'profile', public._knoworno_profile_json(v_profile)
  );
end;
$$;
revoke execute on function public.finish_round(uuid) from public, anon;
grant execute on function public.finish_round(uuid) to authenticated;

-- Mock rewarded ad until Phase 5 AdMob. Server-granted, capped at 3,
-- 30-minute cooldown so it cannot be farmed from the client.
create or replace function public.grant_mock_ad_heart()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_profile public.profiles;
begin
  v_profile := public._knoworno_require_onboarded(v_user_id);
  if v_profile.hearts >= 3 then
    raise exception 'HEARTS_FULL' using errcode = 'P0001';
  end if;
  if v_profile.last_mock_ad_at is not null
     and v_profile.last_mock_ad_at > now() - interval '30 minutes' then
    raise exception 'MOCK_AD_COOLDOWN: next mock ad heart at %',
      to_char(v_profile.last_mock_ad_at + interval '30 minutes',
              'YYYY-MM-DD"T"HH24:MI:SS"Z"')
      using errcode = 'P0001';
  end if;

  update public.profiles
  set hearts = least(3, hearts + 1),
      hearts_updated_at = case when hearts + 1 >= 3 then now()
                               else hearts_updated_at end,
      last_mock_ad_at = now()
  where user_id = v_user_id
  returning * into v_profile;

  return jsonb_build_object(
    'profile', public._knoworno_profile_json(v_profile),
    'mock', true
  );
end;
$$;
revoke execute on function public.grant_mock_ad_heart() from public, anon;
grant execute on function public.grant_mock_ad_heart() to authenticated;

create or replace function public.get_face_stats(p_person_id text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile public.profiles;
begin
  v_profile := public._knoworno_require_onboarded(auth.uid());
  return public._knoworno_face_stats_json(p_person_id, v_profile.country_code);
end;
$$;
revoke execute on function public.get_face_stats(text) from public, anon;
grant execute on function public.get_face_stats(text) to authenticated;

-- Username/country/weekly XP only. Top 50 plus the caller's own row
-- even when ranked below 50. Friends board stays a client placeholder.
create or replace function public.get_leaderboard(p_scope text default 'weekly')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_profile public.profiles;
  v_scope text := lower(trim(coalesce(p_scope, 'weekly')));
  v_week date := public._knoworno_week_start(now());
  v_rows jsonb;
begin
  v_profile := public._knoworno_require_onboarded(v_user_id);
  if v_scope not in ('weekly', 'country') then
    raise exception 'INVALID_SCOPE: weekly or country' using errcode = '22023';
  end if;

  with ranked as (
    select
      row_number() over (order by ws.xp desc, ws.updated_at asc, p.username asc)::integer as rank,
      p.username,
      p.country_code,
      ws.xp as weekly_xp,
      ws.score as weekly_score,
      (ws.user_id = v_user_id) as is_me
    from public.weekly_scores ws
    join public.profiles p on p.user_id = ws.user_id
    where ws.week_start_date = v_week
      and p.onboarded_at is not null
      and (v_scope = 'weekly' or p.country_code = v_profile.country_code)
  ),
  picked as (
    select * from ranked where rank <= 50 or is_me
  )
  select coalesce(jsonb_agg(to_jsonb(picked) order by picked.rank), '[]'::jsonb)
  into v_rows
  from picked;

  -- Caller has no weekly row yet (no scored XP this week): still show
  -- their own row with 0 XP after the ranked players.
  if not exists (
    select 1 from public.weekly_scores ws
    where ws.user_id = v_user_id and ws.week_start_date = v_week
  ) then
    v_rows := v_rows || jsonb_build_array(jsonb_build_object(
      'rank', null,
      'username', v_profile.username,
      'country_code', v_profile.country_code,
      'weekly_xp', 0,
      'weekly_score', 0,
      'is_me', true
    ));
  end if;

  return jsonb_build_object(
    'scope', v_scope,
    'week_start_date', v_week,
    'country_code', case when v_scope = 'country' then v_profile.country_code end,
    'rows', v_rows
  );
end;
$$;
revoke execute on function public.get_leaderboard(text) from public, anon;
grant execute on function public.get_leaderboard(text) to authenticated;
