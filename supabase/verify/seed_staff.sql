-- Staff seed. TEST PROJECTS ONLY.
-- Creates 4 floor managers (fm1-fm4@demo.local) and 10 pickers
-- (picker1-picker10@demo.local), all password Demo@1234, in the admin's
-- godown, each with ONLY its template permissions (floor_manager:
-- create_sheet, assign_sheet, confirm_receipt, resolve_issue,
-- request_catalog, find_stock; picker: pick_sheet).
-- Run in the SQL Editor after bootstrap_admin.sql. Skips emails that
-- already exist, so re-running is safe.

do $$
declare
  v_admin uuid;
  v_godown uuid;
begin
  select id, godown_id into v_admin, v_godown from public.profiles
  where email = 'admin@demo.local' and active = true;
  if v_admin is null then
    raise exception 'SEED SETUP: no active admin@demo.local profile';
  end if;

  perform set_config('request.jwt.claim.sub', v_admin::text, true);
  perform set_config('request.jwt.claims',
    json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);

  if not exists (select 1 from auth.users where lower(email) = 'fm1@demo.local') then
    perform public.create_staff('Floor Manager One', 'fm1@demo.local', 'Demo@1234', 'floor_manager');
  end if;
  if not exists (select 1 from auth.users where lower(email) = 'fm2@demo.local') then
    perform public.create_staff('Floor Manager Two', 'fm2@demo.local', 'Demo@1234', 'floor_manager');
  end if;
  if not exists (select 1 from auth.users where lower(email) = 'fm3@demo.local') then
    perform public.create_staff('Floor Manager Three', 'fm3@demo.local', 'Demo@1234', 'floor_manager');
  end if;
  if not exists (select 1 from auth.users where lower(email) = 'fm4@demo.local') then
    perform public.create_staff('Floor Manager Four', 'fm4@demo.local', 'Demo@1234', 'floor_manager');
  end if;

  if not exists (select 1 from auth.users where lower(email) = 'picker1@demo.local') then
    perform public.create_staff('Picker One', 'picker1@demo.local', 'Demo@1234', 'picker');
  end if;
  if not exists (select 1 from auth.users where lower(email) = 'picker2@demo.local') then
    perform public.create_staff('Picker Two', 'picker2@demo.local', 'Demo@1234', 'picker');
  end if;
  if not exists (select 1 from auth.users where lower(email) = 'picker3@demo.local') then
    perform public.create_staff('Picker Three', 'picker3@demo.local', 'Demo@1234', 'picker');
  end if;
  if not exists (select 1 from auth.users where lower(email) = 'picker4@demo.local') then
    perform public.create_staff('Picker Four', 'picker4@demo.local', 'Demo@1234', 'picker');
  end if;
  if not exists (select 1 from auth.users where lower(email) = 'picker5@demo.local') then
    perform public.create_staff('Picker Five', 'picker5@demo.local', 'Demo@1234', 'picker');
  end if;
  if not exists (select 1 from auth.users where lower(email) = 'picker6@demo.local') then
    perform public.create_staff('Picker Six', 'picker6@demo.local', 'Demo@1234', 'picker');
  end if;
  if not exists (select 1 from auth.users where lower(email) = 'picker7@demo.local') then
    perform public.create_staff('Picker Seven', 'picker7@demo.local', 'Demo@1234', 'picker');
  end if;
  if not exists (select 1 from auth.users where lower(email) = 'picker8@demo.local') then
    perform public.create_staff('Picker Eight', 'picker8@demo.local', 'Demo@1234', 'picker');
  end if;
  if not exists (select 1 from auth.users where lower(email) = 'picker9@demo.local') then
    perform public.create_staff('Picker Nine', 'picker9@demo.local', 'Demo@1234', 'picker');
  end if;
  if not exists (select 1 from auth.users where lower(email) = 'picker10@demo.local') then
    perform public.create_staff('Picker Ten', 'picker10@demo.local', 'Demo@1234', 'picker');
  end if;

  raise notice 'STAFF SEED OK: 4 floor managers + 10 pickers (Demo@1234).';
end;
$$;
