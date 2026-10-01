-- AR Range 008 verify: privacy RLS + v_people. Paste AFTER 008.
-- EXPECTED (as a picker-role user with only pick_sheet):
--   (1) profiles select returns 1 row (own row only).
--   (2) v_people select returns all rows of the caller's godown.
-- EXPECTED (as a manager holding resolve_issue / assign_sheet):
--   (3) profiles select returns all rows of the godown.
-- EXPECTED (as a custom user with only create_sheet):
--   (4) rack_stock select returns rows (available stock visible).
-- EXPECTED (as anyone in the godown):
--   (5) user_permissions select as non-manager returns own rows only.

-- (1) Picker sees only their own profile row.
-- EXPECTED: count = 1.
-- select count(*) from public.profiles;

-- (2) Picker sees every name via v_people.
-- EXPECTED: count = (number of profiles in my godown).
-- select count(*) from public.v_people;

-- (3) Manager sees all profiles.
-- EXPECTED: count = (number of profiles in my godown).
-- select count(*) from public.profiles;

-- (4) Custom create_sheet-only user sees stock.
-- EXPECTED: count >= 0 without error (no permission denial).
-- select count(*) from public.rack_stock;

-- (5) Non-manager sees only own permission rows.
-- EXPECTED: every row has user_id = auth.uid().
-- select distinct user_id = auth.uid() as own_only from public.user_permissions;
select 'VERIFY 008: run each commented query as the noted role and compare with its EXPECTED line' as todo;
