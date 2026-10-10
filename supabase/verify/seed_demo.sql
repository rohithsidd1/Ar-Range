-- InWhen demo seed. TEST PROJECTS ONLY — creates real rows, NOT rolled back.
--
-- What it creates (only if no rack named A-01 exists in the godown):
--   racks: A-01, A-02, A-03 (zone A), B-12, B-13 (zone B, "fast movers"),
--     C-04 (zone C, "overflow")
--   6 SKUs (Indian FMCG, fake-but-well-formed 890… EAN-13 barcodes),
--     each created via create_sku linked to 1-2 racks
--   users (password demo1234): manager@demo.local (manager),
--     fm@demo.local (floor_manager), picker1/picker2@demo.local (picker)
--   as the FM: one IN sheet (3 lines, opened, assigned to picker1)
--     and one empty draft OUT sheet
-- Run in the Supabase SQL Editor after migrations 001-012.
do $$
declare
  v_admin uuid;
  v_godown uuid;
  v_manager uuid;
  v_fm uuid;
  v_picker1 uuid;
  v_picker2 uuid;
  v_rack_a01 uuid;
  v_rack_a02 uuid;
  v_rack_a03 uuid;
  v_rack_b12 uuid;
  v_rack_b13 uuid;
  v_rack_c04 uuid;
  v_sku1 uuid;
  v_sku2 uuid;
  v_sku3 uuid;
  v_sheet_in uuid;
  v_num_in text;
  v_sheet_out uuid;
  v_num_out text;
begin
  select id into v_admin from public.profiles
  where active = true and role_template = 'admin'
  order by created_at limit 1;
  if v_admin is null then
    raise exception 'SEED SETUP: no admin profile';
  end if;
  select godown_id into v_godown from public.profiles where id = v_admin;

  perform set_config('request.jwt.claim.sub', v_admin::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);

  if exists (select 1 from public.racks where godown_id = v_godown and code = 'A-01' and archived_at is null) then
    raise notice 'SEED: A-01 already exists, nothing created.';
    return;
  end if;

  -- Racks (as admin).
  insert into public.racks (godown_id, code, zone, note, created_by) values
    (v_godown, 'A-01', 'A', '', v_admin),
    (v_godown, 'A-02', 'A', '', v_admin),
    (v_godown, 'A-03', 'A', '', v_admin),
    (v_godown, 'B-12', 'B', 'fast movers', v_admin),
    (v_godown, 'B-13', 'B', 'fast movers', v_admin),
    (v_godown, 'C-04', 'C', 'overflow', v_admin);

  select id into v_rack_a01 from public.racks where godown_id = v_godown and code = 'A-01';
  select id into v_rack_a02 from public.racks where godown_id = v_godown and code = 'A-02';
  select id into v_rack_a03 from public.racks where godown_id = v_godown and code = 'A-03';
  select id into v_rack_b12 from public.racks where godown_id = v_godown and code = 'B-12';
  select id into v_rack_b13 from public.racks where godown_id = v_godown and code = 'B-13';
  select id into v_rack_c04 from public.racks where godown_id = v_godown and code = 'C-04';

  -- SKUs (as admin, through create_sku so each lands with its racks).
  perform public.create_sku('8901030012341', 'Tata Salt 1kg', 'TATA-SALT-1KG', 12, array[v_rack_a01]::uuid[]);
  perform public.create_sku('8901719112348', 'Parle-G Biscuits 200g', 'PARLE-G-200G', 24, array[v_rack_a02]::uuid[]);
  perform public.create_sku('8901262012348', 'Amul Taaza Toned Milk 1L', 'AMUL-TAAZA-1L', 12, array[v_rack_b12]::uuid[]);
  perform public.create_sku('8901052112340', 'Maggi Noodles 70g', 'MAGGI-70G', 48, array[v_rack_a03, v_rack_b13]::uuid[]);
  perform public.create_sku('8901030512346', 'Surf Excel Easy Wash 1kg', 'SURF-EXCEL-1KG', 6, array[v_rack_b13]::uuid[]);
  perform public.create_sku('8901557012343', 'MDH Garam Masala 100g', 'MDH-GARAM-100G', 1, array[v_rack_c04]::uuid[]);

  -- Staff (as admin).
  v_manager := public.create_staff('Demo Manager', 'manager@demo.local', 'demo1234', 'manager');
  v_fm := public.create_staff('Demo FM', 'fm@demo.local', 'demo1234', 'floor_manager');
  v_picker1 := public.create_staff('Picker One', 'picker1@demo.local', 'demo1234', 'picker');
  v_picker2 := public.create_staff('Picker Two', 'picker2@demo.local', 'demo1234', 'picker');

  -- Switch to the FM for sheet work.
  perform set_config('request.jwt.claim.sub', v_fm::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', v_fm, 'role', 'authenticated')::text, true);

  select id into v_sku1 from public.skus where godown_id = v_godown and barcode = '8901030012341';
  select id into v_sku2 from public.skus where godown_id = v_godown and barcode = '8901719112348';
  select id into v_sku3 from public.skus where godown_id = v_godown and barcode = '8901262012348';

  -- IN sheet: 3 lines, opened, assigned to picker1.
  select (public.create_sheet('in', 'demo truck')).id into v_sheet_in;
  select number into v_num_in from public.sheets where id = v_sheet_in;
  perform public.add_sheet_line(v_sheet_in, v_sku1, v_rack_a01, 24, false, 12, null);
  perform public.add_sheet_line(v_sheet_in, v_sku2, v_rack_a02, 48, false, 24, null);
  perform public.add_sheet_line(v_sheet_in, v_sku3, v_rack_b12, 12, false, 12, null);
  perform public.open_sheet(v_sheet_in);
  perform public.assign_sheet(v_sheet_in, v_picker1);

  -- Empty draft OUT sheet.
  select (public.create_sheet('out', 'demo dispatch')).id into v_sheet_out;
  select number into v_num_out from public.sheets where id = v_sheet_out;

  raise notice 'SEED OK: 6 racks, 6 SKUs (linked via create_sku), 4 users (demo1234), % open + draft % (picker1).', v_num_in, v_num_out;
end $$;
