-- RLS and trusted-function tests. Run after local_supabase_stub.sql and the migrations
-- (see supabase/tests/run-local.sh). Every check raises an exception on failure.
\set ON_ERROR_STOP on
set client_min_messages = warning;

-- three users: Anna, Ben and an admin
insert into auth.users (id, email, raw_user_meta_data) values
 ('00000000-0000-0000-0000-0000000000a1','anna@example.test','{"first_name":"Anna","language":"ru","terms_accepted":"true","terms_version":"2026-12"}'),
 ('00000000-0000-0000-0000-0000000000b2','ben@example.test','{"first_name":"Ben"}'),
 ('00000000-0000-0000-0000-0000000000ad','admin@example.test','{"first_name":"Admin"}');
insert into public.admin_users (user_id, role) values ('00000000-0000-0000-0000-0000000000ad','admin');

create or replace function pg_temp.as_user(p uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p, 'role', 'authenticated')::text, false);
  execute 'set role authenticated';
end $$;
create or replace function pg_temp.as_anon() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', '{"role":"anon"}', false);
  execute 'set role anon';
end $$;
create or replace function pg_temp.ok(c boolean, msg text) returns void language plpgsql as $$
begin
  if not coalesce(c,false) then raise exception 'FAIL: %', msg; end if;
  raise notice 'ok  %', msg;
end $$;
-- expects the statement to fail
create or replace function pg_temp.denied(sql text, msg text) returns void language plpgsql as $$
begin
  begin
    execute sql;
  exception when others then
    raise notice 'ok  % (%)', msg, sqlerrm;
    return;
  end;
  raise exception 'FAIL (was allowed): %', msg;
end $$;
set client_min_messages = notice;

-- test coupons (the seed has none; Ivan creates his own in the Control Center)
insert into public.coupons (code, percent_off, description, is_test) values
  ('ZONE10', 10, '{"de":"Test"}', true), ('ZONE5', 5, '{"de":"Test"}', true) on conflict (code) do nothing;

-- 1. sign-up trigger
select pg_temp.ok((select count(*) from public.profiles) = 3, 'trigger created 3 profiles');
select pg_temp.ok((select first_name from public.profiles where id='00000000-0000-0000-0000-0000000000a1') = 'Anna', 'first name from sign-up');
select pg_temp.ok((select language from public.profiles where id='00000000-0000-0000-0000-0000000000a1') = 'ru', 'language from sign-up');
select pg_temp.ok((select terms_accepted_at is not null from public.profiles where id='00000000-0000-0000-0000-0000000000a1'), 'consent timestamp stored');
select pg_temp.ok((select count(*) from public.zclub_accounts where member_no ~ '^ZZ-[A-Z0-9]{6}$') = 3, 'Z-Club accounts with member numbers');
select pg_temp.ok((select count(*) from public.carts) = 3, 'carts created');

-- 2. anonymous visitor
select pg_temp.as_anon();
select pg_temp.ok((select count(*) from public.products) = 36, 'anon reads active products');
select pg_temp.ok((select count(*) from public.categories) = 14, 'anon reads categories');
select pg_temp.denied('select * from public.profiles', 'anon cannot read profiles');
select pg_temp.denied('select * from public.orders', 'anon cannot read orders');
select pg_temp.denied('select * from public.zclub_accounts', 'anon cannot read Z-Club');
select pg_temp.denied('select public.play_wheel_round()', 'anon cannot play the wheel');
select pg_temp.denied($$insert into public.products (id,name) values ('hack','x')$$, 'anon cannot add products');
reset role;

-- 3. Anna: own data
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select pg_temp.ok((select count(*) from public.profiles) = 1, 'Anna sees only her profile');
update public.profiles set first_name = 'Anna-Lena' where id = '00000000-0000-0000-0000-0000000000a1';
select pg_temp.ok((select first_name from public.profiles) = 'Anna-Lena', 'Anna edits her name');
select pg_temp.denied($$update public.profiles set terms_accepted_at = null where id = '00000000-0000-0000-0000-0000000000a1'$$, 'Anna cannot change consent timestamp');
update public.profiles set first_name = 'X' where id = '00000000-0000-0000-0000-0000000000b2';
reset role;
select pg_temp.ok((select first_name from public.profiles where id='00000000-0000-0000-0000-0000000000b2') = 'Ben', 'Anna cannot edit Ben (0 rows)');

select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
insert into public.favorites (user_id, product_id) values ('00000000-0000-0000-0000-0000000000a1','e1'), ('00000000-0000-0000-0000-0000000000a1','s2');
select pg_temp.denied($$insert into public.favorites (user_id, product_id) values ('00000000-0000-0000-0000-0000000000b2','e1')$$, 'Anna cannot add favourites for Ben');
insert into public.cart_items (cart_id, item_key, qty)
  select id, 'e1', 2 from public.carts where user_id = '00000000-0000-0000-0000-0000000000a1';
insert into public.cart_items (cart_id, item_key, qty)
  select id, 'b:movie', 1 from public.carts where user_id = '00000000-0000-0000-0000-0000000000a1';
select pg_temp.ok((select count(*) from public.carts) = 1, 'Anna sees only her cart');
select pg_temp.denied($$insert into public.cart_items (cart_id, item_key, qty) values ((select id from public.carts limit 1), 'e2', 500)$$, 'qty limit 99');
reset role;
-- Ben's cart id, used to attack it
select id as ben_cart from public.carts where user_id='00000000-0000-0000-0000-0000000000b2' \gset
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select pg_temp.denied(format($$insert into public.cart_items (cart_id, item_key, qty) values (%L, 'e2', 1)$$, :'ben_cart'), 'Anna cannot write into Ben''s cart');
select pg_temp.denied($$update public.zclub_accounts set points = 99999$$, 'Anna cannot change her Z-Points');
select pg_temp.denied($$insert into public.zclub_transactions (user_id, delta, reason, source) values ('00000000-0000-0000-0000-0000000000a1', 500, 'x', 'admin')$$, 'Anna cannot insert Z-Club transactions');
select pg_temp.denied($$select public.admin_adjust_points((select member_no from public.zclub_accounts limit 1), 500, 'self', 'admin')$$, 'Anna cannot call admin_adjust_points');
select pg_temp.denied($$insert into public.orders (order_no, user_id, fulfillment, subtotal_cents, total_cents) values ('ZZ-FAKE01', '00000000-0000-0000-0000-0000000000a1', 'pickup', 0, 0)$$, 'Anna cannot insert orders directly');
update public.products set price_cents = 1 where id = 'e1';
select pg_temp.ok((select price_cents from public.products where id='e1') <> 1, 'Anna cannot change prices (0 rows)');
select pg_temp.ok((select count(*) from public.coupons) = 0, 'Anna cannot list coupons');
select pg_temp.ok((select public.check_coupon('zone10')->>'percent_off') = '10', 'check_coupon validates a code');
select pg_temp.ok((select public.check_coupon('NOPE')->>'code') is null, 'check_coupon rejects unknown code');

-- demo order computed on the server
select public.create_demo_order('pickup', '18:00', '{"name":"Anna","email":"anna@example.test"}', null,
  '[{"product_id":"e1","qty":2},{"product_id":"s2","qty":1}]', 'ZONE10') as o \gset
select pg_temp.ok((:'o'::jsonb->>'subtotal_cents')::int = (select 2*price_cents from public.products where id='e1') + (select price_cents from public.products where id='s2'), 'server computes subtotal from DB prices');
select pg_temp.ok((:'o'::jsonb->>'is_demo')::boolean, 'order is flagged demo');
select pg_temp.denied($$select public.create_demo_order('pickup', null, '{}', null, '[{"product_id":"b1","qty":1}]')$$, 'beer cannot be ordered online');
select pg_temp.denied($$select public.create_demo_order('delivery', null, '{}', '{}', '[{"product_id":"w1","qty":1}]')$$, 'delivery minimum enforced');
select pg_temp.denied($$select public.create_demo_order('pickup', null, '{}', null, '[{"product_id":"e1","qty":0}]')$$, 'qty 0 rejected');
update public.orders set status = 'demo_completed';
select pg_temp.ok((select status from public.orders limit 1) = 'demo_received', 'customer cannot change order status (0 rows)');
select pg_temp.ok((select count(*) from public.order_items) = 2, 'Anna sees her order items');
select pg_temp.ok((select count(*) from public.notifications) = 1, 'order notification for Anna');

-- wheel: server-side rounds
select public.play_wheel_round() as r1 \gset
select pg_temp.ok((:'r1'::jsonb->>'round')::int = 1, 'wheel round 1 played');
reset role;
-- force a known state: round 1 with 40 points (no unlock)
update public.wheel_rounds set points = 40 where user_id='00000000-0000-0000-0000-0000000000a1';
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select pg_temp.denied($$select public.play_wheel_round()$$, 'round 2 locked below 50 points');
reset role;
update public.wheel_rounds set points = 50 where user_id='00000000-0000-0000-0000-0000000000a1';
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select public.play_wheel_round() as r2 \gset
select pg_temp.ok((:'r2'::jsonb->>'round')::int = 2, 'round 2 unlocked at 50 points');
reset role;
update public.wheel_rounds set points = 69 where user_id='00000000-0000-0000-0000-0000000000a1' and round = 2;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select pg_temp.denied($$select public.play_wheel_round()$$, 'round 3 locked below 70 points');
reset role;
update public.wheel_rounds set points = 70 where user_id='00000000-0000-0000-0000-0000000000a1' and round = 2;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select public.play_wheel_round() as r3 \gset
select pg_temp.ok((:'r3'::jsonb->>'round')::int = 3, 'round 3 unlocked at 70 points');
select pg_temp.denied($$select public.play_wheel_round()$$, 'no 4th round');
select pg_temp.denied($$insert into public.wheel_rounds (user_id, day, round, points) values ('00000000-0000-0000-0000-0000000000a1', current_date + 1, 1, 100)$$, 'Anna cannot write wheel results');
reset role;

-- 4. Ben cannot see Anna's data
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b2');
select pg_temp.ok((select count(*) from public.favorites) = 0, 'Ben sees none of Anna''s favourites');
select pg_temp.ok((select count(*) from public.cart_items) = 0, 'Ben sees none of Anna''s cart items');
select pg_temp.ok((select count(*) from public.orders) = 0, 'Ben sees none of Anna''s orders');
select pg_temp.ok((select count(*) from public.order_items) = 0, 'Ben sees none of Anna''s order items');
select pg_temp.ok((select count(*) from public.notifications) = 0, 'Ben sees none of Anna''s notifications');
select pg_temp.ok((select count(*) from public.zclub_accounts) = 1, 'Ben sees only his Z-Club account');
select pg_temp.ok((select count(*) from public.wheel_rounds) = 0, 'Ben sees none of Anna''s wheel rounds');
delete from public.favorites where user_id = '00000000-0000-0000-0000-0000000000a1';
reset role;
select pg_temp.ok((select count(*) from public.favorites where user_id='00000000-0000-0000-0000-0000000000a1') = 2, 'Ben cannot delete Anna''s favourites');

-- 5. admin
select member_no as anna_no from public.zclub_accounts where user_id='00000000-0000-0000-0000-0000000000a1' \gset
select pg_temp.as_user('00000000-0000-0000-0000-0000000000ad');
select pg_temp.ok(public.is_admin(), 'admin recognised');
select public.admin_adjust_points(:'anna_no', 1500, 'Kauf im Kiosk', 'purchase', 'BON-1') as adj \gset
select pg_temp.ok((:'adj'::jsonb->>'level') = 'SILVER', 'admin books points, level SILVER at 1500');
select pg_temp.denied(format($$select public.admin_adjust_points(%L, -10000, 'x', 'correction')$$, :'anna_no'), 'balance cannot go negative');
update public.products set price_cents = 179 where id = 'e1';
select pg_temp.ok((select price_cents from public.products where id='e1') = 179, 'admin changes a price');
update public.orders set status = 'demo_ready';
select pg_temp.ok((select count(*) from public.orders where status='demo_ready') = 1, 'admin changes order status');
insert into public.notifications (category, title, body) values ('offer', '{"de":"Neu"}', '{"de":"Test"}');
insert into public.user_coupons (user_id, code) values ('00000000-0000-0000-0000-0000000000a1', 'ZONE5');
reset role;

select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select pg_temp.ok((select points from public.zclub_accounts) = 1500, 'Anna sees 1500 real points');
select pg_temp.ok((select count(*) from public.zclub_transactions) = 1, 'Anna sees her transaction');
select pg_temp.ok((select count(*) from public.notifications) = 2, 'Anna sees broadcast + own notification');
select pg_temp.ok((select count(*) from public.coupons) = 1, 'Anna sees only the coupon granted to her');
insert into public.notification_state (user_id, notification_id, read_at)
  select '00000000-0000-0000-0000-0000000000a1', id, now() from public.notifications;
select pg_temp.ok((select count(*) from public.notification_state where read_at is not null) = 2, 'Anna marks notifications read');
reset role;

-- 6. self-service deletion cascades
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b2');
select public.delete_my_account();
reset role;
select pg_temp.ok(not exists (select 1 from auth.users where id='00000000-0000-0000-0000-0000000000b2'), 'Ben deleted his account');
select pg_temp.ok(not exists (select 1 from public.profiles where id='00000000-0000-0000-0000-0000000000b2'), 'profile removed by cascade');
select pg_temp.ok(not exists (select 1 from public.zclub_accounts where user_id='00000000-0000-0000-0000-0000000000b2'), 'Z-Club account removed by cascade');
select pg_temp.ok(exists (select 1 from public.profiles where id='00000000-0000-0000-0000-0000000000a1'), 'Anna untouched');

\echo ALL RLS TESTS PASSED
