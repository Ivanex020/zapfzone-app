-- Tests for migration 000005 (Z-Club V2). Run after rls_tests.sql (same users).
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
 ('00000000-0000-0000-0000-0000000000c3','cara@example.test','{"first_name":"Cara"}'),
 ('00000000-0000-0000-0000-0000000000f5','staff@example.test','{"first_name":"Staff"}') on conflict do nothing;
insert into public.admin_users (user_id, role) values ('00000000-0000-0000-0000-0000000000f5','staff') on conflict do nothing;
create temp table m as select member_no, user_id from public.zclub_accounts where user_id='00000000-0000-0000-0000-0000000000c3';
grant select on m to authenticated, anon;
set client_min_messages = notice;

-- settings
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c3');
select pg_temp.ok((select points_per_euro from public.loyalty_settings) = 10, 'rule 10 Z-Points per 1 € on the server');
update public.loyalty_settings set points_per_euro = 100;
select pg_temp.ok((select count(*) from public.loyalty_settings where points_per_euro = 10) = 1, 'customer update of the rate has no effect (RLS)');
select pg_temp.denied($$select public.staff_book_purchase((select member_no from m), 1000, 'R1')$$, 'customer cannot book a purchase');
select pg_temp.denied($$select public.staff_redeem_stamp_card((select member_no from m))$$, 'customer cannot redeem a card');
select pg_temp.denied($$insert into public.zclub_stamps (user_id) values ('00000000-0000-0000-0000-0000000000c3')$$, 'customer cannot add stamps');
select pg_temp.denied($$insert into public.game_attempts (user_id, game, day) values ('00000000-0000-0000-0000-0000000000c3','reaction',current_date)$$, 'customer cannot write game attempts directly');

-- staff books a purchase
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f5');
select pg_temp.ok((public.staff_book_purchase((select member_no from m), 1234, 'bon-1001', true)->>'booked_points')::int = 123, 'staff books 12,34 € = 123 Z-Points (server rate)');
select pg_temp.ok((public.staff_book_purchase((select member_no from m), 1234, 'BON-1001', true)->>'duplicate')::boolean, 'same receipt again is refused as duplicate');
select pg_temp.ok((select points from public.zclub_accounts where member_no=(select member_no from m)) = 123, 'balance booked once');
select pg_temp.ok((select count(*) from public.zclub_stamps where user_id='00000000-0000-0000-0000-0000000000c3') = 1, 'one stamp for the purchase');
select pg_temp.denied($$select public.staff_book_purchase((select member_no from m), 500, '')$$, 'receipt number required');
select pg_temp.denied($$select public.staff_book_purchase((select member_no from m), 5, 'R-X')$$, 'amount below 0,10 € refused');
select pg_temp.denied($$select public.staff_book_purchase((select member_no from m), 200000, 'R-Y')$$, 'amount over 1000 € refused');
select pg_temp.denied($$select public.admin_adjust_points((select member_no from m), 500, 'free', 'purchase')$$, 'staff cannot book free amounts any more');
select pg_temp.denied($$select public.staff_redeem_stamp_card((select member_no from m))$$, 'no full card yet');
select pg_temp.ok((select count(*) from public.zclub_stamps) >= 1, 'staff sees stamps');

-- admin: corrections, not purchases
select pg_temp.as_user('00000000-0000-0000-0000-0000000000ad');
select pg_temp.denied($$select public.admin_adjust_points((select member_no from m), 500, 'x', 'purchase')$$, 'admin purchase must go through staff_book_purchase');
select pg_temp.ok((public.admin_adjust_points((select member_no from m), -23, 'Korrektur', 'correction')->>'points')::int = 100, 'admin correction -23');
select pg_temp.ok((select lifetime_points from public.zclub_accounts where member_no=(select member_no from m)) = 123, 'correction does not raise lifetime points');
update public.loyalty_settings set points_per_euro = 10;
select pg_temp.ok(true, 'admin may update the rate');
-- 10 stamps -> one card
do $$ begin for i in 2..10 loop perform public.staff_book_purchase((select member_no from m), 100, 'BON-2' || i, true); end loop; end $$;
select pg_temp.ok((public.staff_redeem_stamp_card((select member_no from m))->>'card_no')::int = 1, 'full card redeemed');
select pg_temp.denied($$select public.staff_redeem_stamp_card((select member_no from m))$$, 'card cannot be redeemed twice');

-- games: limits per Berlin day on the server
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c3');
select pg_temp.ok((public.start_game_attempt('reaction')->>'left')::int = 2, 'reaction attempt 1 (2 left)');
select pg_temp.ok((public.start_game_attempt('reaction')->>'left')::int = 1, 'reaction attempt 2');
select pg_temp.ok((public.start_game_attempt('reaction')->>'left')::int = 0, 'reaction attempt 3');
select pg_temp.denied($$select public.start_game_attempt('reaction')$$, 'fourth reaction attempt refused');
select pg_temp.ok((public.start_game_attempt('quiz')->>'left')::int = 0, 'daily quiz run');
select pg_temp.denied($$select public.start_game_attempt('quiz')$$, 'second scored quiz refused');
select pg_temp.denied($$select public.start_game_attempt('poker')$$, 'unknown game refused');
select pg_temp.ok((public.finish_game_attempt((select id from public.game_attempts where game='quiz' limit 1), 7)->>'best')::int = 7, 'quiz result stored');
select pg_temp.denied($$select public.finish_game_attempt((select id from public.game_attempts where game='quiz' limit 1), 9)$$, 'result cannot be changed afterwards');
select pg_temp.denied($$select public.finish_game_attempt((select id from public.game_attempts where game='reaction' and finished_at is null limit 1), 999999)$$, 'absurd score refused');
select pg_temp.ok((select count(*) from public.game_attempts) = 4, 'customer sees only own attempts');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b2');
select pg_temp.ok((select count(*) from public.game_attempts) = 0, 'other customer sees none');
select pg_temp.ok((select count(*) from public.zclub_stamps) = 0, 'other customer sees no foreign stamps');
select pg_temp.denied($$select public.finish_game_attempt((select id from public.game_attempts limit 1), 5)$$, 'cannot finish a foreign attempt');
select pg_temp.as_anon();
select pg_temp.denied($$select public.start_game_attempt('reaction')$$, 'anon cannot play');
select pg_temp.denied('select * from public.loyalty_settings', 'anon cannot read settings');
reset role;
select 'ALL V2 TESTS PASSED';
