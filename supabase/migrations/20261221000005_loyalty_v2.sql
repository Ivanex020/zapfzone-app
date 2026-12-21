-- =====================================================================
-- ZAPFZONE · Migration 000005 · Z-Club V2 (single balance, stamps, game limits)
-- ---------------------------------------------------------------------
-- STATUS: PREPARED, NOT APPLIED. Run only after Ivan's OK:
--   Supabase Dashboard → SQL Editor → New query → paste this file → Run.
-- Safe to run again. It never drops a table, a column or a row and it
-- does not change any existing balance.
--
-- What it adds
--   1. loyalty_settings: the approved rule "10 Z-Points per 1 €" lives on
--      the server (until now the rate was typed in each admin browser).
--   2. staff_book_purchase(): the only way for staff to book a purchase.
--      Points are computed on the server from the amount; the receipt
--      number is required and unique, so the same receipt can never be
--      booked twice (double click, two tills, replayed request).
--   3. zclub_stamps + stamp redemptions: the Stammkarte moves from the
--      device to the server (stamps only for real purchases, booked by
--      staff together with the purchase).
--   4. game_attempts + start/finish functions: Z-Reaction 3 tries and the
--      daily quiz 1 scored run per Berlin day, counted on the server, so
--      reloading the page or changing the phone clock does not reset them.
--   5. admin_adjust_points(): staff may no longer book "purchase" with a
--      free amount (that path skipped the rate and the receipt check);
--      corrections stay admin-only.
-- =====================================================================

-- ---------- 1. settings ----------------------------------------------------
create table if not exists public.loyalty_settings (
  id              boolean primary key default true check (id),
  points_per_euro integer not null default 10 check (points_per_euro between 1 and 100),
  stamps_per_card integer not null default 10 check (stamps_per_card between 1 and 50),
  updated_at      timestamptz not null default now()
);
insert into public.loyalty_settings (id) values (true) on conflict (id) do nothing;
alter table public.loyalty_settings enable row level security;
drop trigger if exists loyalty_settings_updated_at on public.loyalty_settings;
create trigger loyalty_settings_updated_at before update on public.loyalty_settings
  for each row execute function public.tg_set_updated_at();
revoke all on public.loyalty_settings from anon, authenticated;
grant select on public.loyalty_settings to authenticated;
grant update (points_per_euro, stamps_per_card) on public.loyalty_settings to authenticated;
drop policy if exists loyalty_settings_read on public.loyalty_settings;
create policy loyalty_settings_read on public.loyalty_settings for select to authenticated using (true);
drop policy if exists loyalty_settings_admin_upd on public.loyalty_settings;
create policy loyalty_settings_admin_upd on public.loyalty_settings for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ---------- 2. purchases: amount + unique receipt ----------------------------
alter table public.zclub_transactions add column if not exists amount_cents integer
  check (amount_cents is null or amount_cents between 0 and 10000000);

-- Unique receipt per purchase booking. Built only when the existing rows
-- have no duplicate receipt (otherwise it reports them and stays off; the
-- function below still refuses new duplicates).
do $$
begin
  if not exists (
    select 1 from public.zclub_transactions
    where source = 'purchase' and ref is not null
    group by upper(trim(ref)) having count(*) > 1
  ) then
    create unique index if not exists zclub_tx_purchase_ref_uq
      on public.zclub_transactions (upper(trim(ref))) where source = 'purchase' and ref is not null;
  else
    raise notice 'zclub_transactions has duplicate purchase receipts: unique index not created, check them in the Control Center';
  end if;
end $$;

-- ---------- 3. stamps ----------------------------------------------------------
create table if not exists public.zclub_stamps (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  source     text not null default 'purchase' check (source in ('purchase','admin','correction')),
  ref        text check (ref is null or char_length(ref) <= 64),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists zclub_stamps_user_idx on public.zclub_stamps(user_id, created_at desc);
create unique index if not exists zclub_stamps_purchase_ref_uq
  on public.zclub_stamps (upper(trim(ref))) where source = 'purchase' and ref is not null;
alter table public.zclub_stamps enable row level security;

create table if not exists public.zclub_stamp_redemptions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  card_no     integer not null check (card_no >= 1),
  created_by  uuid references auth.users(id) on delete set null,
  redeemed_at timestamptz not null default now(),
  unique (user_id, card_no)
);
alter table public.zclub_stamp_redemptions enable row level security;

revoke all on public.zclub_stamps, public.zclub_stamp_redemptions from anon, authenticated;
grant select on public.zclub_stamps, public.zclub_stamp_redemptions to authenticated;
drop policy if exists zclub_stamps_select on public.zclub_stamps;
create policy zclub_stamps_select on public.zclub_stamps for select to authenticated
  using (user_id = (select auth.uid()) or public.is_staff());
drop policy if exists zclub_stamp_red_select on public.zclub_stamp_redemptions;
create policy zclub_stamp_red_select on public.zclub_stamp_redemptions for select to authenticated
  using (user_id = (select auth.uid()) or public.is_staff());

-- ---------- 4. game attempts ---------------------------------------------------
create table if not exists public.game_attempts (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  game        text not null check (game in ('reaction','quiz')),
  day         date not null,
  started_at  timestamptz not null default now(),
  finished_at timestamptz,
  score       integer check (score is null or score between 0 and 100000),
  meta        jsonb not null default '{}'::jsonb check (jsonb_typeof(meta) = 'object' and length(meta::text) <= 2000)
);
create index if not exists game_attempts_user_idx on public.game_attempts(user_id, game, day);
alter table public.game_attempts enable row level security;
revoke all on public.game_attempts from anon, authenticated;
grant select on public.game_attempts to authenticated;
drop policy if exists game_attempts_select_own on public.game_attempts;
create policy game_attempts_select_own on public.game_attempts for select to authenticated
  using (user_id = (select auth.uid()));

create or replace function public.game_daily_limit(p_game text)
returns integer language sql immutable set search_path = '' as $$
  select case p_game when 'reaction' then 3 when 'quiz' then 1 else 0 end
$$;

-- Starts one attempt. Counts against today's (Berlin) limit at once, so a
-- reload in the middle of a run does not give the attempt back.
create or replace function public.start_game_attempt(p_game text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid()); v_day date := public.berlin_today();
  v_used int; v_lim int := public.game_daily_limit(p_game); v_id uuid;
begin
  if v_uid is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  if v_lim = 0 then raise exception 'unknown game'; end if;
  perform pg_advisory_xact_lock(hashtextextended(v_uid::text || p_game || v_day::text, 0));
  select count(*) into v_used from public.game_attempts where user_id = v_uid and game = p_game and day = v_day;
  if v_used >= v_lim then raise exception 'daily limit reached' using errcode = 'P0001'; end if;
  insert into public.game_attempts (user_id, game, day) values (v_uid, p_game, v_day) returning id into v_id;
  return jsonb_build_object('id', v_id, 'day', v_day, 'used', v_used + 1, 'limit', v_lim, 'left', v_lim - v_used - 1);
end $$;

-- Stores the result once. Scores have no Z-Points value; they are kept
-- for the personal record only. Plausibility caps stop absurd values.
create or replace function public.finish_game_attempt(p_id uuid, p_score integer, p_meta jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := (select auth.uid()); v_a public.game_attempts%rowtype; v_best int; v_cap int;
begin
  if v_uid is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  select * into v_a from public.game_attempts where id = p_id and user_id = v_uid for update;
  if not found then raise exception 'unknown attempt'; end if;
  if v_a.finished_at is not null then raise exception 'attempt already finished' using errcode = 'P0001'; end if;
  v_cap := case v_a.game when 'quiz' then 10 else 5000 end;
  if p_score is null or p_score < 0 or p_score > v_cap then raise exception 'invalid score'; end if;
  if now() - v_a.started_at > interval '30 minutes' then raise exception 'attempt expired' using errcode = 'P0001'; end if;
  update public.game_attempts set finished_at = now(), score = p_score,
    meta = case when jsonb_typeof(p_meta) = 'object' and length(p_meta::text) <= 2000 then p_meta else '{}'::jsonb end
  where id = p_id;
  select max(score) into v_best from public.game_attempts where user_id = v_uid and game = v_a.game and finished_at is not null;
  return jsonb_build_object('score', p_score, 'best', coalesce(v_best, p_score));
end $$;

-- ---------- 5. staff: book a purchase (points + optional stamp) ----------------
create or replace function public.staff_book_purchase(p_member_no text, p_amount_cents integer, p_receipt text, p_stamp boolean default false)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_acc public.zclub_accounts%rowtype; v_rate int; v_pts int; v_ref text := upper(trim(coalesce(p_receipt, '')));
  v_dup public.zclub_transactions%rowtype; v_stamps int; v_card int;
begin
  if not public.is_staff() then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_amount_cents is null or p_amount_cents < 10 or p_amount_cents > 100000 then raise exception 'invalid amount'; end if;
  if v_ref !~ '^[A-Z0-9][A-Z0-9 /._-]{0,63}$' then raise exception 'receipt number required'; end if;
  select * into v_acc from public.zclub_accounts where member_no = upper(trim(p_member_no)) for update;
  if not found then raise exception 'unknown member'; end if;
  perform pg_advisory_xact_lock(hashtextextended('receipt:' || v_ref, 0));
  select * into v_dup from public.zclub_transactions where source = 'purchase' and upper(trim(ref)) = v_ref limit 1;
  if found then
    return jsonb_build_object('duplicate', true, 'receipt', v_ref, 'member_no', v_acc.member_no,
      'same_member', v_dup.user_id = v_acc.user_id, 'points', v_acc.points, 'booked_points', v_dup.delta, 'booked_at', v_dup.created_at);
  end if;
  select points_per_euro into v_rate from public.loyalty_settings where id;
  v_pts := floor(p_amount_cents * coalesce(v_rate, 10) / 100.0)::int;
  if v_pts < 1 then raise exception 'amount too small'; end if;
  insert into public.zclub_transactions (user_id, delta, reason, source, ref, created_by, amount_cents)
  values (v_acc.user_id, v_pts, 'Einkauf ' || to_char(p_amount_cents / 100.0, 'FM999990.00') || ' €', 'purchase', v_ref, (select auth.uid()), p_amount_cents);
  update public.zclub_accounts set points = points + v_pts, lifetime_points = lifetime_points + v_pts
   where user_id = v_acc.user_id returning * into v_acc;
  if p_stamp then
    insert into public.zclub_stamps (user_id, source, ref, created_by) values (v_acc.user_id, 'purchase', v_ref, (select auth.uid()));
  end if;
  select count(*) into v_stamps from public.zclub_stamps where user_id = v_acc.user_id;
  select stamps_per_card into v_card from public.loyalty_settings where id;
  return jsonb_build_object('duplicate', false, 'receipt', v_ref, 'member_no', v_acc.member_no, 'booked_points', v_pts,
    'points', v_acc.points, 'lifetime_points', v_acc.lifetime_points, 'level', public.zclub_level(v_acc.lifetime_points),
    'stamps_total', v_stamps, 'stamp_added', coalesce(p_stamp, false), 'stamps_per_card', coalesce(v_card, 10));
end $$;

-- Staff: hand out the reward of a full Stammkarte (once per card)
create or replace function public.staff_redeem_stamp_card(p_member_no text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_acc public.zclub_accounts%rowtype; v_n int; v_card int; v_done int;
begin
  if not public.is_staff() then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into v_acc from public.zclub_accounts where member_no = upper(trim(p_member_no)) for update;
  if not found then raise exception 'unknown member'; end if;
  select stamps_per_card into v_card from public.loyalty_settings where id;
  select count(*) into v_n from public.zclub_stamps where user_id = v_acc.user_id;
  select count(*) into v_done from public.zclub_stamp_redemptions where user_id = v_acc.user_id;
  if v_n / coalesce(v_card, 10) <= v_done then raise exception 'no full card to redeem' using errcode = 'P0001'; end if;
  insert into public.zclub_stamp_redemptions (user_id, card_no, created_by) values (v_acc.user_id, v_done + 1, (select auth.uid()));
  return jsonb_build_object('member_no', v_acc.member_no, 'card_no', v_done + 1, 'stamps_total', v_n);
end $$;

-- ---------- 6. admin_adjust_points: corrections only, admin only -----------------
create or replace function public.admin_adjust_points(p_member_no text, p_delta int, p_reason text, p_source text default 'admin', p_ref text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_acc public.zclub_accounts%rowtype;
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_delta is null or p_delta = 0 or abs(p_delta) > 100000 then raise exception 'invalid amount'; end if;
  if p_source not in ('admin','reward','correction','redeem') then
    raise exception 'use staff_book_purchase for purchases' using errcode = '22023';
  end if;
  select * into v_acc from public.zclub_accounts where member_no = upper(trim(p_member_no)) for update;
  if not found then raise exception 'unknown member'; end if;
  if v_acc.points + p_delta < 0 then raise exception 'balance would be negative'; end if;
  insert into public.zclub_transactions (user_id, delta, reason, source, ref, created_by)
  values (v_acc.user_id, p_delta, left(coalesce(nullif(trim(p_reason),''),'Buchung'),120), p_source, left(p_ref,64), (select auth.uid()));
  update public.zclub_accounts
     set points = points + p_delta,
         lifetime_points = lifetime_points + case when p_source = 'redeem' then 0 else greatest(p_delta, 0) end
   where user_id = v_acc.user_id
  returning * into v_acc;
  return jsonb_build_object('member_no', v_acc.member_no, 'points', v_acc.points,
                            'lifetime_points', v_acc.lifetime_points, 'level', public.zclub_level(v_acc.lifetime_points));
end $$;

-- ---------- execute rights ----------------------------------------------------------
revoke execute on function public.game_daily_limit(text), public.start_game_attempt(text),
  public.finish_game_attempt(uuid,integer,jsonb), public.staff_book_purchase(text,integer,text,boolean),
  public.staff_redeem_stamp_card(text), public.admin_adjust_points(text,int,text,text,text) from public, anon;
grant execute on function public.game_daily_limit(text), public.start_game_attempt(text),
  public.finish_game_attempt(uuid,integer,jsonb), public.staff_book_purchase(text,integer,text,boolean),
  public.staff_redeem_stamp_card(text), public.admin_adjust_points(text,int,text,text,text) to authenticated;
