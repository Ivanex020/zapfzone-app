-- Tests for migration 000006 (Team + Verkaufsfenster). Run after rls_tests_v2.sql (same users).
\set ON_ERROR_STOP on
set client_min_messages = warning;
create or replace function pg_temp.as_user(p uuid) returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', p, 'role', 'authenticated')::text, false);
  execute 'set role authenticated';
end $$;
create or replace function pg_temp.as_anon() returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', '{"role":"anon"}', false);
  execute 'set role anon';
end $$;
create or replace function pg_temp.ok(c boolean, msg text) returns void language plpgsql as $$
begin
  if not coalesce(c,false) then raise exception 'FAIL: %', msg; end if;
  raise notice 'ok  %', msg;
end $$;
create or replace function pg_temp.denied(sql text, msg text) returns void language plpgsql as $$
begin
  begin execute sql; exception when others then raise notice 'ok  % (%)', msg, sqlerrm; return; end;
  raise exception 'FAIL (was allowed): %', msg;
end $$;
reset role;
insert into auth.users (id, email, raw_user_meta_data) values
 ('00000000-0000-0000-0000-0000000000a6','owner6@example.test','{"first_name":"Ivan"}'),
 ('00000000-0000-0000-0000-0000000000a7','owner7@example.test','{"first_name":"Zweit"}'),
 ('00000000-0000-0000-0000-0000000000d8','lena@example.test','{"first_name":"Lena","staff_request":true}'),
 ('00000000-0000-0000-0000-0000000000c3','cara@example.test','{"first_name":"Cara"}'),
 ('00000000-0000-0000-0000-0000000000f5','staff@example.test','{"first_name":"Staff"}') on conflict do nothing;
insert into public.admin_users (user_id, role) values
 ('00000000-0000-0000-0000-0000000000a6','admin'), ('00000000-0000-0000-0000-0000000000a7','admin'),
 ('00000000-0000-0000-0000-0000000000f5','staff') on conflict (user_id) do nothing;
insert into public.products (id, name, price_cents, is_test, active) values
 ('pos-real', 'Cola', 250, false, true), ('pos-test', 'Testcola', 199, true, true), ('pos-null', 'Ohne Preis', null, false, true)
 on conflict (id) do update set price_cents = excluded.price_cents, is_test = excluded.is_test, active = true;
create temp table m as select member_no, user_id from public.zclub_accounts where user_id='00000000-0000-0000-0000-0000000000c3';
create temp table r (k text primary key, v jsonb);
grant select on m to authenticated, anon;
grant select, insert on r to authenticated;
set client_min_messages = notice;

-- customer and anon
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c3');
select pg_temp.denied($$select * from public.admin_team_list()$$, 'customer cannot read the team');
select pg_temp.denied($$select public.staff_pos_sale('[{"name":"x","unit_cents":100}]', 'cash', gen_random_uuid())$$, 'customer cannot write a sale');
select pg_temp.denied($$select public.admin_set_team_member(auth.uid(), 'staff')$$, 'customer cannot make itself a seller');
select pg_temp.denied($$insert into public.pos_sales (sale_no, client_ref, total_cents, payment) values ('V-X', gen_random_uuid(), 1, 'cash')$$, 'customer cannot insert sales directly');
select pg_temp.as_anon();
select pg_temp.denied($$select public.staff_pos_sale('[{"name":"x","unit_cents":100}]', 'cash', gen_random_uuid())$$, 'anon cannot write a sale');

-- owner manages the team
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a6');
select pg_temp.ok((select count(*) from public.admin_team_list() where email = 'lena@example.test' and role is null) = 1, 'owner sees the open request from the Control Center registration');
select pg_temp.ok((select count(*) from public.admin_team_list() where email = 'cara@example.test') = 0, 'normal app customers are not listed as requests');
select pg_temp.ok((public.admin_set_team_member('00000000-0000-0000-0000-0000000000d8', 'staff', 1::smallint, 'Lena')->>'ok')::boolean, 'owner activates Lena as seller 1');
select pg_temp.ok((public.admin_set_team_member('00000000-0000-0000-0000-0000000000f5', 'staff', 2::smallint, null)->>'ok')::boolean, 'owner numbers the existing staff member as seller 2');
select pg_temp.denied($$select public.admin_set_team_member('00000000-0000-0000-0000-0000000000f5', 'staff', 1::smallint, null)$$, 'seller number cannot be given twice');
select pg_temp.denied($$select public.admin_set_team_member(auth.uid(), null)$$, 'owner cannot remove their own role');
select pg_temp.denied($$select public.admin_set_team_member('00000000-0000-0000-0000-0000000000a7', null)$$, 'another admin cannot be changed from the Control Center');
select pg_temp.denied($$select public.admin_set_team_member('00000000-0000-0000-0000-0000000000d8', 'admin')$$, 'nobody becomes admin through the team function');
select pg_temp.ok((public.admin_find_account('LENA@example.test')->>'role') = 'staff', 'find account by e-mail (case-insensitive)');

-- seller 1 sells
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d8');
select pg_temp.ok((public.my_staff_info()->>'seller_no') = '1', 'seller knows their number');
select pg_temp.denied($$select * from public.admin_team_list()$$, 'seller cannot read the team');
insert into r select 's1', public.staff_pos_sale('[{"product_id":"pos-real","qty":2},{"name":"Tabak","unit_cents":350}]',
  'cash', '00000000-0000-4000-8000-000000000001', (select member_no from m), true, 1000, 'tse-77');
select pg_temp.ok((select (v->>'total_cents')::int = 850 and (v->>'change_cents')::int = 150 and (v->>'points')::int = 85 and v->>'seller' = 'Lena' from r where k = 's1'), 'sale: server price 2×2,50 + 3,50 = 8,50 €, change 1,50 €, 85 Z-Points');
select pg_temp.ok((select (public.staff_pos_sale('[{"product_id":"pos-real","qty":9}]', 'card', '00000000-0000-4000-8000-000000000001')->>'duplicate')::boolean), 'same client reference = same sale, not booked twice');
select pg_temp.ok((select count(*) from public.pos_sales where client_ref = '00000000-0000-4000-8000-000000000001') = 1, 'only one row for the repeated request');
select pg_temp.denied($$select public.staff_pos_sale('[{"product_id":"pos-test","qty":1}]', 'cash', gen_random_uuid())$$, 'test price cannot be sold');
select pg_temp.denied($$select public.staff_pos_sale('[{"product_id":"pos-null","qty":1}]', 'cash', gen_random_uuid())$$, 'product without price cannot be sold');
select pg_temp.denied($$select public.staff_pos_sale('[{"product_id":"pos-real","qty":1,"unit_cents":1}]', 'cash', gen_random_uuid(), null, false, 100)$$, 'cash given below total refused (browser price ignored)');
select pg_temp.denied($$select public.staff_pos_sale('[{"product_id":"pos-real","qty":1}]', 'bitcoin', gen_random_uuid())$$, 'unknown payment refused');
select pg_temp.denied($$select public.staff_pos_sale('[]', 'cash', gen_random_uuid())$$, 'empty sale refused');
select pg_temp.denied($$select public.staff_pos_sale('[{"name":"x","unit_cents":100}]', 'cash', gen_random_uuid(), 'ZZ-000000')$$, 'unknown member refused');
select pg_temp.denied($$select public.admin_pos_void((select id from public.pos_sales limit 1), 'x')$$, 'seller cannot void');
select pg_temp.denied($$update public.pos_sales set total_cents = 1$$, 'seller cannot change sales');
reset role;
select pg_temp.ok((select points from public.zclub_accounts where user_id = (select user_id from m)) >= 85, 'points on the member account');
select pg_temp.ok((select count(*) from public.zclub_stamps where ref = (select v->>'sale_no' from r where k = 's1')) = 1, 'stamp booked with the sale number');
select pg_temp.ok((select tse_receipt from public.pos_sales where client_ref = '00000000-0000-4000-8000-000000000001') = 'TSE-77', 'receipt number of the certified till stored');

-- seller 2 sees only own sales, owner sees all
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f5');
select public.staff_pos_sale('[{"name":"Chips","unit_cents":199}]', 'card', gen_random_uuid());
select pg_temp.ok((select count(*) from public.pos_sales) = 1, 'seller 2 sees only their own sale');
select pg_temp.ok((select count(*) from public.pos_sale_items) = 1, 'seller 2 sees only their own items');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a6');
select pg_temp.ok((select count(*) from public.pos_sales) = 2, 'owner sees all sales');
create temp table before as select points, lifetime_points from public.zclub_accounts where user_id = (select user_id from m);
select pg_temp.denied($$select public.admin_pos_void((select id from public.pos_sales where seller_label = 'Lena'), '')$$, 'storno needs a reason');
select pg_temp.ok((public.admin_pos_void((select id from public.pos_sales where seller_label = 'Lena'), 'falsch getippt')->>'points_back')::int = 85, 'owner voids the sale, 85 points back');
select pg_temp.denied($$select public.admin_pos_void((select id from public.pos_sales where seller_label = 'Lena'), 'again')$$, 'a sale cannot be voided twice');
reset role;
select pg_temp.ok((select z.points = b.points - 85 and z.lifetime_points = b.lifetime_points - 85 from public.zclub_accounts z, before b where z.user_id = (select user_id from m)), 'balance and lifetime reduced by the storno');
select pg_temp.ok((select count(*) from public.zclub_stamps where ref = (select v->>'sale_no' from r where k = 's1')) = 0, 'stamp of the voided sale removed');
-- owner blocks seller 1
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a6');
select public.admin_set_team_member('00000000-0000-0000-0000-0000000000d8', null);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d8');
select pg_temp.denied($$select public.staff_pos_sale('[{"name":"x","unit_cents":100}]', 'cash', gen_random_uuid())$$, 'blocked seller cannot sell any more');
reset role;
select pg_temp.ok((select count(*) from auth.users where id = '00000000-0000-0000-0000-0000000000d8') = 1, 'blocked seller account itself is kept');
\echo 'PASSED rls_tests_v3'
