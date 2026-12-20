-- =====================================================================
-- ZAPFZONE APP V1 · Supabase schema, Row Level Security, trusted functions
-- ---------------------------------------------------------------------
-- Run once in Supabase Dashboard → SQL Editor → New query → Run.
-- Safe to run again: it creates what is missing and replaces functions
-- and policies. It never drops a table, a column or any row.
--
-- Security model
--   * Every table has RLS enabled. Browser clients use the publishable
--     (anon) key and can only do what the policies below allow.
--   * A user sees only their own profile, settings, favourites, cart,
--     orders, notifications, Z-Club account and game rounds.
--   * Z-Club balances, orders and Glücksrad results are written only by
--     SECURITY DEFINER functions. The browser cannot set points, prices,
--     order status or game results.
--   * Admin rights come from public.admin_users, which only the project
--     owner can fill (SQL Editor). Every admin action is checked on the
--     server with public.is_admin().
--   * No service_role / secret key is ever needed in the frontend.
-- =====================================================================

-- ---------- helpers ---------------------------------------------------
create or replace function public.tg_set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- Calendar day in Berlin (reset of daily games at 00:00 Europe/Berlin)
create or replace function public.berlin_today()
returns date language sql stable set search_path = '' as $$
  select (now() at time zone 'Europe/Berlin')::date
$$;

-- ---------- admin users -------------------------------------------------
create table if not exists public.admin_users (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  role       text not null default 'admin' check (role in ('admin','staff')),
  created_at timestamptz not null default now()
);
alter table public.admin_users enable row level security;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.admin_users a
    where a.user_id = (select auth.uid()) and a.role = 'admin'
  )
$$;

create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.admin_users a
    where a.user_id = (select auth.uid()) and a.role in ('admin','staff')
  )
$$;

drop policy if exists admin_users_select_self on public.admin_users;
create policy admin_users_select_self on public.admin_users
  for select to authenticated using (user_id = (select auth.uid()));

-- ---------- profiles ----------------------------------------------------
create table if not exists public.profiles (
  id                uuid primary key references auth.users(id) on delete cascade,
  first_name        text not null default '' check (char_length(first_name) <= 40),
  last_name         text check (last_name is null or char_length(last_name) <= 60),
  phone             text check (phone is null or phone ~ '^[+0-9][0-9 /()-]{4,23}$'),
  language          text not null default 'de' check (language in ('de','en','ua','ru')),
  terms_accepted_at timestamptz,
  terms_version     text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
alter table public.profiles enable row level security;
drop trigger if exists profiles_updated_at on public.profiles;
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.tg_set_updated_at();

-- ---------- user settings -----------------------------------------------
create table if not exists public.user_settings (
  user_id          uuid primary key references auth.users(id) on delete cascade,
  notify           jsonb not null default '{"promo":true,"newp":true,"xp":true,"lvl":true}'::jsonb
                   check (jsonb_typeof(notify) = 'object'),
  marketing_opt_in boolean not null default false,
  updated_at       timestamptz not null default now()
);
alter table public.user_settings enable row level security;
drop trigger if exists user_settings_updated_at on public.user_settings;
create trigger user_settings_updated_at before update on public.user_settings
  for each row execute function public.tg_set_updated_at();

-- ---------- catalog -----------------------------------------------------
create table if not exists public.categories (
  id         text primary key check (id ~ '^[a-z0-9_-]{1,32}$'),
  name       jsonb not null default '{}'::jsonb,   -- {"de":"Energy","en":"Energy",...}
  sort       integer not null default 100,
  active     boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.categories enable row level security;
drop trigger if exists categories_updated_at on public.categories;
create trigger categories_updated_at before update on public.categories
  for each row execute function public.tg_set_updated_at();

create table if not exists public.products (
  id              text primary key check (id ~ '^[A-Za-z0-9_-]{1,64}$'),
  category_id     text references public.categories(id) on update cascade on delete set null,
  name            text not null check (char_length(name) between 1 and 120),
  brand           text check (brand is null or char_length(brand) <= 80),
  size_label      text check (size_label is null or char_length(size_label) <= 40),
  price_cents     integer check (price_cents is null or price_cents >= 0),
  old_price_cents integer check (old_price_cents is null or old_price_cents > coalesce(price_cents, 0)),
  stock           integer not null default 0 check (stock >= 0),
  active          boolean not null default true,
  is_test         boolean not null default true,   -- true = Testprodukt / Testpreis
  is_new          boolean not null default false,
  is_bestseller   boolean not null default false,
  is_alcohol      boolean not null default false,
  min_age         smallint not null default 0 check (min_age in (0,16,18)),
  shippable       boolean not null default true,
  image_url       text check (image_url is null or image_url ~ '^https://'),
  description     jsonb not null default '{}'::jsonb,
  tags            text[] not null default '{}',
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index if not exists products_category_idx on public.products(category_id);
create index if not exists products_active_idx on public.products(active) where active;
alter table public.products enable row level security;
drop trigger if exists products_updated_at on public.products;
create trigger products_updated_at before update on public.products
  for each row execute function public.tg_set_updated_at();

-- ---------- favourites --------------------------------------------------
-- product_id is not a foreign key on purpose: the app still ships a
-- built-in catalog and the Control Center can publish its own IDs.
create table if not exists public.favorites (
  user_id    uuid not null references auth.users(id) on delete cascade,
  product_id text not null check (product_id ~ '^[A-Za-z0-9_-]{1,64}$'),
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);
alter table public.favorites enable row level security;

-- ---------- carts -------------------------------------------------------
create table if not exists public.carts (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null unique references auth.users(id) on delete cascade,
  coupon_code text check (coupon_code is null or coupon_code ~ '^[A-Z0-9]{3,20}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.carts enable row level security;
drop trigger if exists carts_updated_at on public.carts;
create trigger carts_updated_at before update on public.carts
  for each row execute function public.tg_set_updated_at();

create table if not exists public.cart_items (
  cart_id    uuid not null references public.carts(id) on delete cascade,
  item_key   text not null check (item_key ~ '^(b:)?[A-Za-z0-9_-]{1,64}$'),  -- product id or "b:<bundle>"
  qty        integer not null check (qty between 1 and 99),
  updated_at timestamptz not null default now(),
  primary key (cart_id, item_key)
);
alter table public.cart_items enable row level security;
drop trigger if exists cart_items_updated_at on public.cart_items;
create trigger cart_items_updated_at before update on public.cart_items
  for each row execute function public.tg_set_updated_at();

create or replace function public.owns_cart(p_cart uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.carts c where c.id = p_cart and c.user_id = (select auth.uid()))
$$;

-- ---------- coupons -----------------------------------------------------
create table if not exists public.coupons (
  code         text primary key check (code ~ '^[A-Z0-9]{3,20}$'),
  percent_off  integer not null check (percent_off between 1 and 50),
  description  jsonb not null default '{}'::jsonb,
  active       boolean not null default true,
  is_test      boolean not null default true,
  valid_from   timestamptz,
  valid_until  timestamptz,
  created_at   timestamptz not null default now()
);
alter table public.coupons enable row level security;

-- Coupons a user personally owns ("Meine Gutscheine"), granted by admin/server
create table if not exists public.user_coupons (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  code       text not null references public.coupons(code) on update cascade on delete cascade,
  granted_at timestamptz not null default now(),
  used_at    timestamptz,
  unique (user_id, code)
);
create index if not exists user_coupons_user_idx on public.user_coupons(user_id);
alter table public.user_coupons enable row level security;

-- ---------- notifications ----------------------------------------------
create table if not exists public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid references auth.users(id) on delete cascade,  -- null = for all users
  category   text not null check (category in ('offer','order','reward','activity','product','personal')),
  title      jsonb not null default '{}'::jsonb,
  body       jsonb not null default '{}'::jsonb,
  link       text check (link is null or char_length(link) <= 200),
  created_at timestamptz not null default now(),
  expires_at timestamptz
);
create index if not exists notifications_user_idx on public.notifications(user_id, created_at desc);
alter table public.notifications enable row level security;

create table if not exists public.notification_state (
  user_id         uuid not null references auth.users(id) on delete cascade,
  notification_id uuid not null references public.notifications(id) on delete cascade,
  read_at         timestamptz,
  hidden_at       timestamptz,
  primary key (user_id, notification_id)
);
alter table public.notification_state enable row level security;

-- ---------- orders (DEMO until a real order process exists) -------------
create table if not exists public.orders (
  id             uuid primary key default gen_random_uuid(),
  order_no       text not null unique,
  user_id        uuid not null references auth.users(id) on delete cascade,
  is_demo        boolean not null default true check (is_demo),  -- real orders need a new migration
  status         text not null default 'demo_received'
                 check (status in ('demo_received','demo_preparing','demo_ready','demo_completed','demo_cancelled')),
  fulfillment    text not null check (fulfillment in ('pickup','delivery','shipping')),
  slot           text check (slot is null or char_length(slot) <= 40),
  contact        jsonb not null default '{}'::jsonb,
  address        jsonb,
  coupon_code    text,
  subtotal_cents integer not null check (subtotal_cents >= 0),
  discount_cents integer not null default 0 check (discount_cents >= 0),
  fee_cents      integer not null default 0 check (fee_cents >= 0),
  total_cents    integer not null check (total_cents >= 0),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index if not exists orders_user_idx on public.orders(user_id, created_at desc);
alter table public.orders enable row level security;
drop trigger if exists orders_updated_at on public.orders;
create trigger orders_updated_at before update on public.orders
  for each row execute function public.tg_set_updated_at();

create table if not exists public.order_items (
  id               bigint generated always as identity primary key,
  order_id         uuid not null references public.orders(id) on delete cascade,
  product_id       text not null,
  name             text not null,
  qty              integer not null check (qty between 1 and 99),
  unit_price_cents integer not null check (unit_price_cents >= 0),
  line_total_cents integer not null check (line_total_cents >= 0)
);
create index if not exists order_items_order_idx on public.order_items(order_id);
alter table public.order_items enable row level security;

-- ---------- Z-Club --------------------------------------------------------
create table if not exists public.zclub_accounts (
  user_id         uuid primary key references auth.users(id) on delete cascade,
  member_no       text not null unique check (member_no ~ '^ZZ-[A-Z0-9]{6}$'),
  points          integer not null default 0 check (points >= 0),
  lifetime_points integer not null default 0 check (lifetime_points >= 0),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
alter table public.zclub_accounts enable row level security;
drop trigger if exists zclub_accounts_updated_at on public.zclub_accounts;
create trigger zclub_accounts_updated_at before update on public.zclub_accounts
  for each row execute function public.tg_set_updated_at();

create table if not exists public.zclub_transactions (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  delta      integer not null check (delta <> 0 and delta between -100000 and 100000),
  reason     text not null check (char_length(reason) between 1 and 120),
  source     text not null check (source in ('purchase','admin','reward','correction','redeem')),
  ref        text check (ref is null or char_length(ref) <= 64),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists zclub_tx_user_idx on public.zclub_transactions(user_id, created_at desc);
alter table public.zclub_transactions enable row level security;

-- Levels: Bronze 0 · Silver 1500 · Gold 3000 · VIP 5000 lifetime Z-Points
-- (10 Z-Points per 1 € → 150 € / 300 € / 500 €; changed 2026-12-20, see migration 000003)
create or replace function public.zclub_level(p_lifetime integer)
returns text language sql immutable set search_path = '' as $$
  select case when p_lifetime >= 5000 then 'VIP'
              when p_lifetime >= 3000 then 'GOLD'
              when p_lifetime >= 1500 then 'SILVER'
              else 'BRONZE' end
$$;

-- ---------- games -------------------------------------------------------
-- Glücksrad: one session per Berlin day, up to 3 rounds.
-- Round 2 needs >= 50 Game Points in round 1, round 3 needs >= 70 in round 2.
-- Game Points are separate from Z-Club points.
create table if not exists public.wheel_rounds (
  user_id    uuid not null references auth.users(id) on delete cascade,
  day        date not null,
  round      smallint not null check (round between 1 and 3),
  points     integer not null check (points >= 0),
  created_at timestamptz not null default now(),
  primary key (user_id, day, round)
);
alter table public.wheel_rounds enable row level security;

-- =====================================================================
-- Privileges. Supabase may grant broad default privileges on new tables:
-- revoke them, then grant exactly what each role needs. RLS still applies.
-- =====================================================================
revoke all on public.admin_users, public.profiles, public.user_settings, public.categories,
  public.products, public.favorites, public.carts, public.cart_items, public.coupons,
  public.user_coupons, public.notifications, public.notification_state, public.orders,
  public.order_items, public.zclub_accounts, public.zclub_transactions, public.wheel_rounds
  from anon, authenticated;

grant select on public.categories, public.products to anon, authenticated;
grant insert, update, delete on public.categories, public.products to authenticated;   -- admin policies below
grant select on public.admin_users to authenticated;
grant select on public.profiles to authenticated;
grant update (first_name, last_name, phone, language) on public.profiles to authenticated;
grant select, insert, update on public.user_settings to authenticated;
grant select, insert, delete on public.favorites to authenticated;
grant select, insert, update on public.carts to authenticated;
grant select, insert, update, delete on public.cart_items to authenticated;
grant select, insert, update, delete on public.coupons to authenticated;              -- admin only (policies)
grant select on public.user_coupons to authenticated;
grant insert, delete on public.user_coupons to authenticated;                          -- admin only (policies)
grant select on public.notifications to authenticated;
grant insert, delete on public.notifications to authenticated;                         -- admin only (policies)
grant select, insert, update on public.notification_state to authenticated;
grant select on public.orders, public.order_items to authenticated;
grant update (status) on public.orders to authenticated;                               -- staff only (policies)
grant select on public.zclub_accounts, public.zclub_transactions, public.wheel_rounds to authenticated;

-- =====================================================================
-- Row Level Security policies
-- =====================================================================
-- profiles
drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles for select to authenticated
  using (id = (select auth.uid()) or public.is_staff());
drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- user_settings
drop policy if exists settings_select_own on public.user_settings;
create policy settings_select_own on public.user_settings for select to authenticated
  using (user_id = (select auth.uid()));
drop policy if exists settings_insert_own on public.user_settings;
create policy settings_insert_own on public.user_settings for insert to authenticated
  with check (user_id = (select auth.uid()));
drop policy if exists settings_update_own on public.user_settings;
create policy settings_update_own on public.user_settings for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- categories / products: everyone reads active rows, admins manage
drop policy if exists categories_read on public.categories;
create policy categories_read on public.categories for select to anon, authenticated
  using (active or public.is_admin());
drop policy if exists categories_admin_ins on public.categories;
create policy categories_admin_ins on public.categories for insert to authenticated with check (public.is_admin());
drop policy if exists categories_admin_upd on public.categories;
create policy categories_admin_upd on public.categories for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists categories_admin_del on public.categories;
create policy categories_admin_del on public.categories for delete to authenticated using (public.is_admin());

drop policy if exists products_read on public.products;
create policy products_read on public.products for select to anon, authenticated
  using (active or public.is_admin());
drop policy if exists products_admin_ins on public.products;
create policy products_admin_ins on public.products for insert to authenticated with check (public.is_admin());
drop policy if exists products_admin_upd on public.products;
create policy products_admin_upd on public.products for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists products_admin_del on public.products;
create policy products_admin_del on public.products for delete to authenticated using (public.is_admin());

-- favorites
drop policy if exists favorites_select_own on public.favorites;
create policy favorites_select_own on public.favorites for select to authenticated
  using (user_id = (select auth.uid()));
drop policy if exists favorites_insert_own on public.favorites;
create policy favorites_insert_own on public.favorites for insert to authenticated
  with check (user_id = (select auth.uid()));
drop policy if exists favorites_delete_own on public.favorites;
create policy favorites_delete_own on public.favorites for delete to authenticated
  using (user_id = (select auth.uid()));

-- carts
drop policy if exists carts_select_own on public.carts;
create policy carts_select_own on public.carts for select to authenticated
  using (user_id = (select auth.uid()));
drop policy if exists carts_insert_own on public.carts;
create policy carts_insert_own on public.carts for insert to authenticated
  with check (user_id = (select auth.uid()));
drop policy if exists carts_update_own on public.carts;
create policy carts_update_own on public.carts for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists cart_items_select_own on public.cart_items;
create policy cart_items_select_own on public.cart_items for select to authenticated
  using (public.owns_cart(cart_id));
drop policy if exists cart_items_insert_own on public.cart_items;
create policy cart_items_insert_own on public.cart_items for insert to authenticated
  with check (public.owns_cart(cart_id));
drop policy if exists cart_items_update_own on public.cart_items;
create policy cart_items_update_own on public.cart_items for update to authenticated
  using (public.owns_cart(cart_id)) with check (public.owns_cart(cart_id));
drop policy if exists cart_items_delete_own on public.cart_items;
create policy cart_items_delete_own on public.cart_items for delete to authenticated
  using (public.owns_cart(cart_id));

-- coupons: codes are not listable by customers (check_coupon() validates a code)
drop policy if exists coupons_admin_all on public.coupons;
create policy coupons_admin_all on public.coupons for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists coupons_select_owned on public.coupons;
create policy coupons_select_owned on public.coupons for select to authenticated
  using (exists (select 1 from public.user_coupons uc
                 where uc.code = coupons.code and uc.user_id = (select auth.uid())));

drop policy if exists user_coupons_select_own on public.user_coupons;
create policy user_coupons_select_own on public.user_coupons for select to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());
drop policy if exists user_coupons_admin_ins on public.user_coupons;
create policy user_coupons_admin_ins on public.user_coupons for insert to authenticated with check (public.is_admin());
drop policy if exists user_coupons_admin_del on public.user_coupons;
create policy user_coupons_admin_del on public.user_coupons for delete to authenticated using (public.is_admin());

-- notifications
drop policy if exists notifications_select_own on public.notifications;
create policy notifications_select_own on public.notifications for select to authenticated
  using ((user_id is null or user_id = (select auth.uid())) and (expires_at is null or expires_at > now())
         or public.is_admin());
drop policy if exists notifications_admin_ins on public.notifications;
create policy notifications_admin_ins on public.notifications for insert to authenticated with check (public.is_admin());
drop policy if exists notifications_admin_del on public.notifications;
create policy notifications_admin_del on public.notifications for delete to authenticated using (public.is_admin());

drop policy if exists nstate_select_own on public.notification_state;
create policy nstate_select_own on public.notification_state for select to authenticated
  using (user_id = (select auth.uid()));
drop policy if exists nstate_insert_own on public.notification_state;
create policy nstate_insert_own on public.notification_state for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (
    select 1 from public.notifications n where n.id = notification_id
      and (n.user_id is null or n.user_id = (select auth.uid()))));
drop policy if exists nstate_update_own on public.notification_state;
create policy nstate_update_own on public.notification_state for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- orders: read own; staff read all and change status; inserts only via create_demo_order()
drop policy if exists orders_select_own on public.orders;
create policy orders_select_own on public.orders for select to authenticated
  using (user_id = (select auth.uid()) or public.is_staff());
drop policy if exists orders_staff_update on public.orders;
create policy orders_staff_update on public.orders for update to authenticated
  using (public.is_staff()) with check (public.is_staff());

drop policy if exists order_items_select_own on public.order_items;
create policy order_items_select_own on public.order_items for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id
                 and (o.user_id = (select auth.uid()) or public.is_staff())));

-- Z-Club: read only for the owner (admins via functions)
drop policy if exists zclub_select_own on public.zclub_accounts;
create policy zclub_select_own on public.zclub_accounts for select to authenticated
  using (user_id = (select auth.uid()) or public.is_staff());
drop policy if exists zclub_tx_select_own on public.zclub_transactions;
create policy zclub_tx_select_own on public.zclub_transactions for select to authenticated
  using (user_id = (select auth.uid()) or public.is_staff());

-- games
drop policy if exists wheel_select_own on public.wheel_rounds;
create policy wheel_select_own on public.wheel_rounds for select to authenticated
  using (user_id = (select auth.uid()));

-- =====================================================================
-- New user: profile, settings, cart and Z-Club account are created here.
-- Only first name, language and the consent timestamp come from sign-up.
-- =====================================================================
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_lang text := coalesce(nullif(v_meta->>'language',''), 'de');
  v_no   text;
  i      int := 0;
begin
  if v_lang not in ('de','en','ua','ru') then v_lang := 'de'; end if;
  insert into public.profiles (id, first_name, last_name, language, terms_accepted_at, terms_version)
  values (new.id,
          left(coalesce(v_meta->>'first_name',''), 40),
          nullif(left(coalesce(v_meta->>'last_name',''), 60), ''),
          v_lang,
          case when (v_meta->>'terms_accepted') = 'true' then now() end,
          nullif(left(coalesce(v_meta->>'terms_version',''), 20), ''))
  on conflict (id) do nothing;
  insert into public.user_settings (user_id) values (new.id) on conflict (user_id) do nothing;
  insert into public.carts (user_id) values (new.id) on conflict (user_id) do nothing;
  loop
    i := i + 1;
    v_no := 'ZZ-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
    exit when char_length(v_no) = 9 and v_no ~ '^ZZ-[A-Z0-9]{6}$'
              and not exists (select 1 from public.zclub_accounts z where z.member_no = v_no);
    if i > 50 then raise exception 'member number generation failed'; end if;
  end loop;
  insert into public.zclub_accounts (user_id, member_no) values (new.id, v_no) on conflict (user_id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Accounts that already existed before this migration
insert into public.profiles (id) select u.id from auth.users u on conflict (id) do nothing;
insert into public.user_settings (user_id) select u.id from auth.users u on conflict (user_id) do nothing;
insert into public.carts (user_id) select u.id from auth.users u on conflict (user_id) do nothing;

-- =====================================================================
-- Trusted functions (callable with supabase.rpc from the app)
-- =====================================================================

-- Make sure the caller has all their rows (e.g. after an interrupted sign-up)
create or replace function public.ensure_my_account()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := (select auth.uid()); v_no text; i int := 0;
begin
  if v_uid is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  insert into public.profiles (id) values (v_uid) on conflict (id) do nothing;
  insert into public.user_settings (user_id) values (v_uid) on conflict (user_id) do nothing;
  insert into public.carts (user_id) values (v_uid) on conflict (user_id) do nothing;
  if not exists (select 1 from public.zclub_accounts where user_id = v_uid) then
    loop
      i := i + 1;
      v_no := 'ZZ-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
      exit when char_length(v_no) = 9 and v_no ~ '^ZZ-[A-Z0-9]{6}$'
                and not exists (select 1 from public.zclub_accounts z where z.member_no = v_no);
      if i > 50 then raise exception 'member number generation failed'; end if;
    end loop;
    insert into public.zclub_accounts (user_id, member_no) values (v_uid, v_no) on conflict (user_id) do nothing;
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- Validate a coupon code without exposing the coupon list
create or replace function public.check_coupon(p_code text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce((
    select jsonb_build_object('code', c.code, 'percent_off', c.percent_off,
                              'description', c.description, 'is_test', c.is_test)
    from public.coupons c
    where c.code = upper(trim(p_code)) and c.active
      and (c.valid_from is null or c.valid_from <= now())
      and (c.valid_until is null or c.valid_until > now())
  ), jsonb_build_object('code', null))
$$;

-- DEMO order: prices, discount and fees are computed on the server from
-- public.products. Nothing is sent to the kiosk or a courier.
create or replace function public.create_demo_order(
  p_fulfillment text, p_slot text, p_contact jsonb, p_address jsonb, p_items jsonb, p_coupon text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_item jsonb; v_p public.products%rowtype; v_qty int;
  v_sub int := 0; v_disc int := 0; v_fee int := 0; v_pct int := 0;
  v_order uuid; v_no text; v_coupon text;
begin
  if v_uid is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  if p_fulfillment not in ('pickup','delivery','shipping') then raise exception 'invalid fulfillment'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 40 then
    raise exception 'invalid items';
  end if;
  if jsonb_typeof(coalesce(p_contact,'{}'::jsonb)) <> 'object' or length(coalesce(p_contact,'{}'::jsonb)::text) > 600
     or (p_address is not null and (jsonb_typeof(p_address) <> 'object' or length(p_address::text) > 600)) then
    raise exception 'invalid contact data';
  end if;
  if (select count(*) from public.orders o where o.user_id = v_uid and o.created_at > now() - interval '1 day') >= 20 then
    raise exception 'too many demo orders today';
  end if;

  -- validate every line before writing anything
  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := (v_item->>'qty')::int;
    if v_qty is null or v_qty < 1 or v_qty > 99 then raise exception 'invalid quantity'; end if;
    select * into v_p from public.products p where p.id = v_item->>'product_id' and p.active;
    if not found then raise exception 'unknown product %', v_item->>'product_id'; end if;
    if v_p.price_cents is null then raise exception 'product % has no price', v_p.id; end if;
    if v_p.is_alcohol or v_p.min_age >= 16 then raise exception 'age restricted product % only in the kiosk', v_p.id; end if;
    if p_fulfillment = 'shipping' and not v_p.shippable then raise exception 'product % cannot be shipped', v_p.id; end if;
    if v_p.stock < v_qty then raise exception 'not enough stock for %', v_p.id; end if;
    v_sub := v_sub + v_p.price_cents * v_qty;
  end loop;

  if p_coupon is not null and trim(p_coupon) <> '' then
    select c.code, c.percent_off into v_coupon, v_pct from public.coupons c
    where c.code = upper(trim(p_coupon)) and c.active
      and (c.valid_from is null or c.valid_from <= now()) and (c.valid_until is null or c.valid_until > now());
    if v_coupon is null then raise exception 'invalid coupon'; end if;
    v_disc := round(v_sub * v_pct / 100.0);
  end if;

  if p_fulfillment = 'delivery' then
    if v_sub - v_disc < 1500 then raise exception 'minimum order for local delivery is 15.00'; end if;
    v_fee := 350;
  elsif p_fulfillment = 'shipping' then
    v_fee := case when v_sub - v_disc >= 4000 then 0 else 490 end;
  end if;

  v_no := 'ZZ-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
  while exists (select 1 from public.orders o where o.order_no = v_no) loop
    v_no := 'ZZ-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
  end loop;

  insert into public.orders (order_no, user_id, fulfillment, slot, contact, address, coupon_code,
                             subtotal_cents, discount_cents, fee_cents, total_cents)
  values (v_no, v_uid, p_fulfillment, left(p_slot, 40), coalesce(p_contact,'{}'::jsonb),
          case when p_fulfillment = 'pickup' then null else p_address end, v_coupon,
          v_sub, v_disc, v_fee, greatest(0, v_sub - v_disc + v_fee))
  returning id into v_order;

  insert into public.order_items (order_id, product_id, name, qty, unit_price_cents, line_total_cents)
  select v_order, p.id, p.name, (x->>'qty')::int, p.price_cents, p.price_cents * (x->>'qty')::int
  from jsonb_array_elements(p_items) x join public.products p on p.id = x->>'product_id';

  insert into public.notifications (user_id, category, title, body)
  values (v_uid, 'order',
          jsonb_build_object('de','Demo-Bestellung '||v_no,'en','Demo order '||v_no,'ua','Демо-замовлення '||v_no,'ru','Демо-заказ '||v_no),
          jsonb_build_object('de','Nur Demo: nicht an den Kiosk übermittelt, keine Zahlung.',
                             'en','Demo only: not sent to the kiosk, no payment.',
                             'ua','Лише демо: не передано в кіоск, без оплати.',
                             'ru','Только демо: не передано в киоск, без оплаты.'));

  return jsonb_build_object('id', v_order, 'order_no', v_no, 'is_demo', true,
    'subtotal_cents', v_sub, 'discount_cents', v_disc, 'fee_cents', v_fee,
    'total_cents', greatest(0, v_sub - v_disc + v_fee));
end $$;

-- Glücksrad round, decided on the server (random segment, daily limit, unlocks)
create or replace function public.play_wheel_round()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_uid   uuid := (select auth.uid());
  v_day   date := public.berlin_today();
  v_segs  int[] := array[10,20,30,40,50,60,80,100];
  v_last  record;
  v_round int; v_idx int; v_pts int; v_ok boolean; v_total int;
begin
  if v_uid is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  perform pg_advisory_xact_lock(hashtextextended(v_uid::text || v_day::text, 0));
  select round, points into v_last from public.wheel_rounds
    where user_id = v_uid and day = v_day order by round desc limit 1;
  if not found then
    v_round := 1;
  elsif v_last.round >= 3 then
    raise exception 'wheel session finished for today' using errcode = 'P0001';
  elsif (v_last.round = 1 and v_last.points < 50) or (v_last.round = 2 and v_last.points < 70) then
    raise exception 'next round not unlocked' using errcode = 'P0001';
  else
    v_round := v_last.round + 1;
  end if;
  v_idx := 1 + floor(random() * array_length(v_segs, 1))::int;
  v_pts := v_segs[v_idx];
  insert into public.wheel_rounds (user_id, day, round, points) values (v_uid, v_day, v_round, v_pts);
  v_ok := (v_round = 1 and v_pts >= 50) or (v_round = 2 and v_pts >= 70);
  select coalesce(sum(points),0) into v_total from public.wheel_rounds where user_id = v_uid and day = v_day;
  return jsonb_build_object('day', v_day, 'round', v_round, 'segment', v_idx - 1, 'points', v_pts,
                            'next_unlocked', v_ok and v_round < 3, 'session_points', v_total);
end $$;

-- Admin / staff: book Z-Points for a member (e.g. after a confirmed purchase)
create or replace function public.admin_adjust_points(p_member_no text, p_delta int, p_reason text, p_source text default 'admin', p_ref text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_acc public.zclub_accounts%rowtype;
begin
  if not public.is_staff() then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_delta is null or p_delta = 0 or abs(p_delta) > 100000 then raise exception 'invalid amount'; end if;
  if p_source not in ('purchase','admin','reward','correction','redeem') then raise exception 'invalid source'; end if;
  if p_source <> 'purchase' and not public.is_admin() then raise exception 'only admins may book this source' using errcode = '42501'; end if;
  select * into v_acc from public.zclub_accounts where member_no = upper(trim(p_member_no)) for update;
  if not found then raise exception 'unknown member'; end if;
  if v_acc.points + p_delta < 0 then raise exception 'balance would be negative'; end if;
  insert into public.zclub_transactions (user_id, delta, reason, source, ref, created_by)
  values (v_acc.user_id, p_delta, left(coalesce(nullif(trim(p_reason),''),'Buchung'),120), p_source, left(p_ref,64), (select auth.uid()));
  update public.zclub_accounts
     set points = points + p_delta,
         lifetime_points = lifetime_points + greatest(p_delta, 0)
   where user_id = v_acc.user_id
  returning * into v_acc;
  return jsonb_build_object('member_no', v_acc.member_no, 'points', v_acc.points,
                            'lifetime_points', v_acc.lifetime_points, 'level', public.zclub_level(v_acc.lifetime_points));
end $$;

-- Self-service account deletion (DSGVO Art. 17). Deletes the auth user;
-- every table above cascades. Demo orders are deleted with it.
create or replace function public.delete_my_account()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := (select auth.uid());
begin
  if v_uid is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  delete from auth.users where id = v_uid;
  return jsonb_build_object('deleted', true);
end $$;

-- Execute rights: nothing for anon, only what is needed for signed-in users
revoke execute on function public.is_admin(), public.is_staff(), public.owns_cart(uuid), public.ensure_my_account(),
  public.check_coupon(text), public.create_demo_order(text,text,jsonb,jsonb,jsonb,text), public.play_wheel_round(),
  public.admin_adjust_points(text,int,text,text,text), public.delete_my_account(), public.handle_new_user()
  from public, anon;
grant execute on function public.is_admin(), public.is_staff(), public.owns_cart(uuid), public.ensure_my_account(),
  public.check_coupon(text), public.create_demo_order(text,text,jsonb,jsonb,jsonb,text), public.play_wheel_round(),
  public.admin_adjust_points(text,int,text,text,text), public.delete_my_account()
  to authenticated;
grant execute on function public.zclub_level(int), public.berlin_today() to anon, authenticated;
-- used inside read policies of categories/products, return false for anonymous visitors
grant execute on function public.is_admin(), public.is_staff() to anon;
