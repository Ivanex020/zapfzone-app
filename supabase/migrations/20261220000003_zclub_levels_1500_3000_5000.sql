-- ZAPFZONE · Z-Club levels (Ivan, 2026-12-20): 10 Z-Points per 1 €,
-- Silver from 150 € = 1500, Gold from 300 € = 3000, VIP from 500 € = 5000 lifetime Z-Points.
-- Only replaces one function. No table, row or balance is changed. Safe to run again.
create or replace function public.zclub_level(p_lifetime integer)
returns text language sql immutable set search_path = '' as $$
  select case when p_lifetime >= 5000 then 'VIP'
              when p_lifetime >= 3000 then 'GOLD'
              when p_lifetime >= 1500 then 'SILVER'
              else 'BRONZE' end
$$;
