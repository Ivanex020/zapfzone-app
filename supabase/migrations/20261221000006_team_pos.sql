-- =====================================================================
-- ZAPFZONE · Migration 000006 · Team (Verkäufer 1–4) + Verkaufsfenster (POS)
-- ---------------------------------------------------------------------
-- Needs migration 000005 (loyalty_settings, zclub_stamps, amount_cents).
-- Idempotent and non-destructive: only new columns, tables and functions.
--
--   1. admin_users gets display_name + seller_no ("Verkäufer 1" …).
--      Sellers register themselves in the Control Center; the owner
--      (role admin) gives them the role "staff" there. Admins are still
--      made only in SQL; nobody can change their own row.
--   2. pos_sales + pos_sale_items: every sale from the sales window with
--      items, total, payment (cash / card / other), seller and optional
--      Z-Club member. Prices come from public.products on the server;
--      the browser only sends product ids and quantities.
--   3. staff_pos_sale(): the only way to write a sale. Idempotent through
--      a client reference (double click / repeated request = same sale).
--      Books Z-Points (rate from loyalty_settings) and an optional stamp
--      with the sale number as unique reference.
--   4. admin_pos_void(): admin-only storno, reverses points and stamp.
--
-- NOTE: this is an internal sales log, NOT a certified cash register
-- (KassenSichV / TSE). The official receipt comes from the certified
-- till; its number can be stored in tse_receipt.
-- =====================================================================

-- ---------- 1. team -------------------------------------------------------
alter table public.admin_users add column if not exists display_name text
  check (display_name is null or char_length(display_name) between 1 and 40);
alter table public.admin_users add column if not exists seller_no smallint
  check (seller_no is null or seller_no between 1 and 9);
create unique index if not exists admin_users_seller_no_uq on public.admin_users(seller_no) where seller_no is not null;

-- Team list for the owner: members + open requests (accounts registered
-- in the Control Center that do not have a role yet).
create or replace function public.admin_team_list()
returns table (user_id uuid, email text, first_name text, role text, display_name text,
               seller_no smallint, created_at timestamptz, is_self boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return query
    select u.id, u.email::text, coalesce(p.first_name, ''), a.role, a.display_name, a.seller_no,
           coalesce(a.created_at, u.created_at), u.id = (select auth.uid())
      from auth.users u
      left join public.admin_users a on a.user_id = u.id
      left join public.profiles p on p.id = u.id
     where a.user_id is not null
        or (u.raw_user_meta_data->>'staff_request') = 'true'
     order by (a.role = 'admin') desc nulls last, a.seller_no nulls last, u.created_at;
end $$;

-- Find a registered account by e-mail (when the seller registered in the app).
create or replace function public.admin_find_account(p_email text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v jsonb;
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  select jsonb_build_object('user_id', u.id, 'email', u.email, 'first_name', coalesce(p.first_name, ''),
                            'role', a.role)
    into v
    from auth.users u left join public.profiles p on p.id = u.id left join public.admin_users a on a.user_id = u.id
   where lower(u.email) = lower(trim(coalesce(p_email, '')))
   limit 1;
  return v;
end $$;

-- Give / change / take away the seller role. p_role: 'staff' or null (remove).
create or replace function public.admin_set_team_member(p_user uuid, p_role text, p_seller_no smallint default null, p_display_name text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_row public.admin_users%rowtype; v_name text := nullif(left(trim(coalesce(p_display_name, '')), 40), '');
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_user is null or not exists (select 1 from auth.users where id = p_user) then raise exception 'unknown account'; end if;
  if p_user = (select auth.uid()) then raise exception 'own role cannot be changed'; end if;
  select * into v_row from public.admin_users where user_id = p_user;
  if found and v_row.role = 'admin' then raise exception 'admins are managed in SQL only'; end if;
  if p_role is null then
    delete from public.admin_users where user_id = p_user;
    return jsonb_build_object('ok', true, 'role', null);
  end if;
  if p_role <> 'staff' then raise exception 'invalid role'; end if;
  if p_seller_no is not null and (p_seller_no < 1 or p_seller_no > 9) then raise exception 'invalid seller number'; end if;
  if p_seller_no is not null and exists (select 1 from public.admin_users where seller_no = p_seller_no and user_id <> p_user) then
    raise exception 'seller number taken';
  end if;
  insert into public.admin_users (user_id, role, seller_no, display_name)
  values (p_user, 'staff', p_seller_no, v_name)
  on conflict (user_id) do update set role = 'staff', seller_no = excluded.seller_no, display_name = excluded.display_name;
  return jsonb_build_object('ok', true, 'role', 'staff', 'seller_no', p_seller_no, 'display_name', v_name);
end $$;

-- What the signed-in staff member may know about themselves (label for the till).
create or replace function public.my_staff_info()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('role', a.role, 'seller_no', a.seller_no, 'display_name', a.display_name)
    from public.admin_users a where a.user_id = (select auth.uid())
$$;

-- ---------- 2. sales ------------------------------------------------------
create sequence if not exists public.pos_sale_seq;

create table if not exists public.pos_sales (
  id               uuid primary key default gen_random_uuid(),
  sale_no          text not null unique,
  client_ref       uuid not null unique,
  seller_id        uuid references auth.users(id) on delete set null,
  seller_label     text check (seller_label is null or char_length(seller_label) <= 60),
  total_cents      integer not null check (total_cents between 1 and 1000000),
  payment          text not null check (payment in ('cash','card','other')),
  cash_given_cents integer check (cash_given_cents is null or cash_given_cents between 0 and 1000000),
  change_cents     integer check (change_cents is null or change_cents >= 0),
  member_user_id   uuid references auth.users(id) on delete set null,
  member_no        text check (member_no is null or member_no ~ '^ZZ-[A-Z0-9]{6}$'),
  points           integer not null default 0 check (points >= 0),
  stamp            boolean not null default false,
  tse_receipt      text check (tse_receipt is null or char_length(tse_receipt) <= 64),
  status           text not null default 'done' check (status in ('done','void')),
  void_reason      text check (void_reason is null or char_length(void_reason) <= 120),
  voided_by        uuid references auth.users(id) on delete set null,
  voided_at        timestamptz,
  created_at       timestamptz not null default now()
);
create index if not exists pos_sales_created_idx on public.pos_sales(created_at desc);
create index if not exists pos_sales_seller_idx on public.pos_sales(seller_id, created_at desc);
alter table public.pos_sales enable row level security;

create table if not exists public.pos_sale_items (
  id          uuid primary key default gen_random_uuid(),
  sale_id     uuid not null references public.pos_sales(id) on delete cascade,
  product_id  text,
  name        text not null check (char_length(name) between 1 and 120),
  qty         integer not null check (qty between 1 and 99),
  unit_cents  integer not null check (unit_cents between 0 and 100000),
  line_cents  integer not null check (line_cents between 0 and 1000000)
);
create index if not exists pos_sale_items_sale_idx on public.pos_sale_items(sale_id);
alter table public.pos_sale_items enable row level security;

revoke all on public.pos_sales, public.pos_sale_items from anon, authenticated;
grant select on public.pos_sales, public.pos_sale_items to authenticated;
-- admin sees every sale, a seller only their own
drop policy if exists pos_sales_read on public.pos_sales;
create policy pos_sales_read on public.pos_sales for select to authenticated
  using (public.is_admin() or (public.is_staff() and seller_id = (select auth.uid())));
drop policy if exists pos_sale_items_read on public.pos_sale_items;
create policy pos_sale_items_read on public.pos_sale_items for select to authenticated
  using (exists (select 1 from public.pos_sales s where s.id = sale_id
                 and (public.is_admin() or (public.is_staff() and s.seller_id = (select auth.uid())))));

-- ---------- 3. write a sale -------------------------------------------------
-- p_items: [{"product_id":"bier-01","qty":2}, {"name":"Sonstiges","unit_cents":250,"qty":1}]
create or replace function public.staff_pos_sale(p_items jsonb, p_payment text, p_client_ref uuid,
  p_member_no text default null, p_stamp boolean default false, p_cash_given_cents integer default null,
  p_tse_receipt text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid()); v_sale public.pos_sales%rowtype; v_old public.pos_sales%rowtype;
  v_it jsonb; v_qty int; v_unit int; v_name text; v_pid text; v_total int := 0; v_lines jsonb := '[]'::jsonb;
  v_prod public.products%rowtype; v_acc public.zclub_accounts%rowtype; v_rate int; v_pts int := 0;
  v_label text; v_me public.admin_users%rowtype; v_tse text := nullif(upper(trim(coalesce(p_tse_receipt, ''))), '');
  v_change int; v_stamps int; v_card int; v_member text := nullif(upper(trim(coalesce(p_member_no, ''))), '');
begin
  if not public.is_staff() then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_client_ref is null then raise exception 'client reference required'; end if;
  perform pg_advisory_xact_lock(hashtextextended('pos:' || p_client_ref::text, 0));
  select * into v_old from public.pos_sales where client_ref = p_client_ref;
  if found then
    return jsonb_build_object('duplicate', true, 'sale_no', v_old.sale_no, 'total_cents', v_old.total_cents,
      'change_cents', v_old.change_cents, 'points', v_old.points, 'payment', v_old.payment);
  end if;
  if p_payment is null or p_payment not in ('cash','card','other') then raise exception 'invalid payment'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) < 1 or jsonb_array_length(p_items) > 60 then
    raise exception 'invalid items';
  end if;
  if v_tse is not null and v_tse !~ '^[A-Z0-9][A-Z0-9 /._-]{0,63}$' then raise exception 'invalid receipt number'; end if;

  for v_it in select * from jsonb_array_elements(p_items) loop
    v_qty := coalesce((v_it->>'qty')::int, 1);
    if v_qty < 1 or v_qty > 99 then raise exception 'invalid quantity'; end if;
    v_pid := nullif(v_it->>'product_id', '');
    if v_pid is not null then
      select * into v_prod from public.products where id = v_pid and active;
      if not found then raise exception 'unknown product %', v_pid; end if;
      if v_prod.price_cents is null or v_prod.is_test then raise exception 'product without real price %', v_pid; end if;
      v_unit := v_prod.price_cents;
      v_name := left(v_prod.name || coalesce(' ' || v_prod.size_label, ''), 120);
    else
      v_name := nullif(left(trim(coalesce(v_it->>'name', '')), 60), '');
      v_unit := (v_it->>'unit_cents')::int;
      if v_name is null then v_name := 'Sonstiges'; end if;
      if v_unit is null or v_unit < 1 or v_unit > 100000 then raise exception 'invalid free amount'; end if;
    end if;
    v_total := v_total + v_unit * v_qty;
    v_lines := v_lines || jsonb_build_object('product_id', v_pid, 'name', v_name, 'qty', v_qty, 'unit', v_unit);
  end loop;
  if v_total < 1 or v_total > 1000000 then raise exception 'invalid total'; end if;

  if p_payment = 'cash' and p_cash_given_cents is not null then
    if p_cash_given_cents < v_total then raise exception 'cash given too small'; end if;
    v_change := p_cash_given_cents - v_total;
  end if;

  select * into v_me from public.admin_users where user_id = v_uid;
  v_label := coalesce(v_me.display_name, case when v_me.seller_no is not null then 'Verkäufer ' || v_me.seller_no end,
                      (select nullif(first_name, '') from public.profiles where id = v_uid), 'Kasse');

  if v_member is not null then
    select * into v_acc from public.zclub_accounts where member_no = v_member for update;
    if not found then raise exception 'unknown member'; end if;
  end if;

  insert into public.pos_sales (sale_no, client_ref, seller_id, seller_label, total_cents, payment, cash_given_cents,
                                change_cents, member_user_id, member_no, tse_receipt)
  values ('V-' || lpad(nextval('public.pos_sale_seq')::text, 6, '0'), p_client_ref, v_uid, v_label, v_total, p_payment,
          case when p_payment = 'cash' then p_cash_given_cents end, v_change, v_acc.user_id, v_acc.member_no, v_tse)
  returning * into v_sale;

  insert into public.pos_sale_items (sale_id, product_id, name, qty, unit_cents, line_cents)
  select v_sale.id, x->>'product_id', x->>'name', (x->>'qty')::int, (x->>'unit')::int, (x->>'qty')::int * (x->>'unit')::int
    from jsonb_array_elements(v_lines) x;

  if v_acc.user_id is not null then
    select points_per_euro, stamps_per_card into v_rate, v_card from public.loyalty_settings where id;
    v_pts := floor(v_total * coalesce(v_rate, 10) / 100.0)::int;
    if v_pts >= 1 then
      insert into public.zclub_transactions (user_id, delta, reason, source, ref, created_by, amount_cents)
      values (v_acc.user_id, v_pts, 'Einkauf ' || to_char(v_total / 100.0, 'FM999990.00') || ' €', 'purchase', v_sale.sale_no, v_uid, v_total);
      update public.zclub_accounts set points = points + v_pts, lifetime_points = lifetime_points + v_pts
       where user_id = v_acc.user_id returning * into v_acc;
    else
      v_pts := 0;
    end if;
    if p_stamp then
      insert into public.zclub_stamps (user_id, source, ref, created_by) values (v_acc.user_id, 'purchase', v_sale.sale_no, v_uid);
    end if;
    update public.pos_sales set points = v_pts, stamp = coalesce(p_stamp, false) where id = v_sale.id;
    select count(*) into v_stamps from public.zclub_stamps where user_id = v_acc.user_id;
  end if;

  return jsonb_build_object('duplicate', false, 'sale_no', v_sale.sale_no, 'total_cents', v_total,
    'payment', p_payment, 'change_cents', v_change, 'points', v_pts, 'seller', v_label,
    'member_no', v_acc.member_no, 'member_points', v_acc.points,
    'level', case when v_acc.user_id is not null then public.zclub_level(v_acc.lifetime_points) end,
    'stamp_added', v_acc.user_id is not null and coalesce(p_stamp, false),
    'stamps_total', v_stamps, 'stamps_per_card', coalesce(v_card, 10));
end $$;

-- ---------- 4. storno (admin only) ------------------------------------------
create or replace function public.admin_pos_void(p_sale uuid, p_reason text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_s public.pos_sales%rowtype; v_acc public.zclub_accounts%rowtype; v_back int := 0;
        v_reason text := nullif(left(trim(coalesce(p_reason, '')), 120), '');
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  if v_reason is null then raise exception 'reason required'; end if;
  select * into v_s from public.pos_sales where id = p_sale for update;
  if not found then raise exception 'unknown sale'; end if;
  if v_s.status = 'void' then raise exception 'already void'; end if;
  if v_s.member_user_id is not null and v_s.points > 0 then
    select * into v_acc from public.zclub_accounts where user_id = v_s.member_user_id for update;
    if found then
      v_back := least(v_acc.points, v_s.points);
      if v_back > 0 then
        insert into public.zclub_transactions (user_id, delta, reason, source, ref, created_by)
        values (v_s.member_user_id, -v_back, left('Storno ' || v_s.sale_no || ': ' || v_reason, 120), 'correction', v_s.sale_no, (select auth.uid()));
      end if;
      update public.zclub_accounts set points = points - v_back,
             lifetime_points = greatest(0, lifetime_points - v_s.points)
       where user_id = v_s.member_user_id;
    end if;
  end if;
  if v_s.stamp then
    delete from public.zclub_stamps where source = 'purchase' and upper(trim(ref)) = v_s.sale_no;
  end if;
  update public.pos_sales set status = 'void', void_reason = v_reason, voided_by = (select auth.uid()), voided_at = now()
   where id = p_sale;
  return jsonb_build_object('ok', true, 'sale_no', v_s.sale_no, 'points_back', v_back);
end $$;

revoke execute on function public.admin_team_list(), public.admin_find_account(text),
  public.admin_set_team_member(uuid, text, smallint, text), public.my_staff_info(),
  public.staff_pos_sale(jsonb, text, uuid, text, boolean, integer, text), public.admin_pos_void(uuid, text)
  from public, anon;
grant execute on function public.admin_team_list(), public.admin_find_account(text),
  public.admin_set_team_member(uuid, text, smallint, text), public.my_staff_info(),
  public.staff_pos_sale(jsonb, text, uuid, text, boolean, integer, text), public.admin_pos_void(uuid, text)
  to authenticated;
