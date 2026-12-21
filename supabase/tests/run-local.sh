#!/usr/bin/env bash
# Runs the migrations and RLS tests against a throw-away local PostgreSQL database.
# Usage: supabase/tests/run-local.sh   (needs a local postgres superuser "postgres")
set -eo pipefail
cd "$(dirname "$0")/../.."
DB=zz_rls_test
run(){ su postgres -c "psql -q -At -v ON_ERROR_STOP=1 -d $DB -f $PWD/$1" 2>&1 | grep -E "ok  |FAIL|ERROR|PASSED" || true; }
su postgres -c "dropdb --if-exists $DB" && su postgres -c "createdb $DB"
run supabase/tests/local_supabase_stub.sql
for f in supabase/migrations/2026122000000*.sql; do run "$f"; done
run supabase/migrations/20261220000001_zapfzone_v1_schema.sql   # second run: must be idempotent
run supabase/tests/rls_tests.sql
# removal of test coupons keeps own coupons
su postgres -c "psql -q -At -d $DB -c \"insert into public.coupons (code, percent_off, is_test) values ('IVAN15', 15, false) on conflict do nothing\""
run supabase/migrations/20261220000004_remove_test_coupons.sql
R=$(su postgres -c "psql -At -d $DB -c \"select string_agg(code, ',' order by code) from public.coupons\"")
[ "$R" = "IVAN15" ] && echo "ok   test coupons removed, own coupon kept" || echo "FAIL coupons after removal: $R"
# migration 000005 on top of a database that already has data (like the live project), twice (idempotent)
run supabase/migrations/20261221000005_loyalty_v2.sql
run supabase/migrations/20261221000005_loyalty_v2.sql
run supabase/tests/rls_tests_v2.sql
# migration 000006 (team + sales window), twice (idempotent)
run supabase/migrations/20261221000006_team_pos.sql
run supabase/migrations/20261221000006_team_pos.sql
run supabase/tests/rls_tests_v3.sql
