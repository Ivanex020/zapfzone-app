-- ZAPFZONE · remove the test coupons ZONE10 and ZONE5 (Ivan, 2026-12-20).
-- Own coupons are created in the Control Center (Kunden & Kasse → Gutscheine).
-- Deletes only these two test codes (and who had them); safe to run again.
delete from public.coupons where code in ('ZONE10', 'ZONE5') and is_test;
