-- InWhen RPC smoke test. Paste into the Supabase SQL Editor AFTER all
-- migrations (001-016).
-- Rolls everything back: ends with raise exception 'SMOKE OK: ...' so the
-- database is left exactly as found. The error text carries the summary.
do $$
declare
  v_admin uuid;
  v_godown uuid;
  v_fm uuid;
  v_picker uuid;
  v_rack1 uuid;
  v_rack2 uuid;
  v_sku uuid;
  v_tok1 uuid;
  v_tok2 uuid;
  v_sheet_in uuid;
  v_num_in text;
  v_line1 uuid;
  v_line2 uuid;
  v_line3 uuid;
  v_sheet_busy uuid;
  v_num_busy text;
  v_sheet_out uuid;
  v_num_out text;
  v_oline uuid;
  v_sheet_out2 uuid;
  v_sheet_parcel uuid;
  v_parcel_n integer;
  v_req uuid;
  v_sku2 uuid;
  v_issue uuid;
  v_n integer;
  v_m integer;
  v_t text;
  v_moves integer;
  v_notifs integer;
  v_summary text;
begin
  -- 1. Admin fixture + impersonation plumbing.
  select id into v_admin from public.profiles
  where active = true and role_template = 'admin'
  order by created_at limit 1;
  if v_admin is null then raise exception 'SMOKE SETUP: no admin profile'; end if;
  select godown_id into v_godown from public.profiles where id = v_admin;

  perform set_config('request.jwt.claim.sub', v_admin::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);

  -- 2. Staff.
  v_fm := public.create_staff('Smoke FM', 'smoke-fm@test.local', 'smoke123', 'floor_manager');
  v_picker := public.create_staff('Smoke Picker', 'smoke-picker@test.local', 'smoke123', 'picker');

  -- 3. Racks + SKU, inserted directly as admin.
  insert into public.racks (godown_id, code, zone, created_by)
  values (v_godown, 'SMK-01', 'Z', v_admin) returning id into v_rack1;
  insert into public.racks (godown_id, code, zone, created_by)
  values (v_godown, 'SMK-02', 'Z', v_admin) returning id into v_rack2;
  insert into public.skus (godown_id, barcode, sku_code, name, pack_qty, created_by)
  values (v_godown, '99900000000001', 'SMK-ITEM-1', 'SMOKE-ITEM', 12, v_admin)
  returning id into v_sku;
  -- 012+ requires an IN line's rack to be linked (or overridden): link the
  -- smoke SKU to both smoke racks, or every add_sheet_line below raises
  -- RACK_NOT_LINKED.
  insert into public.sku_racks (sku_id, rack_id, godown_id, created_by)
  values (v_sku, v_rack1, v_godown, v_admin), (v_sku, v_rack2, v_godown, v_admin);
  select qr_token into v_tok1 from public.racks where id = v_rack1;
  select qr_token into v_tok2 from public.racks where id = v_rack2;

  -- 4. FM inward sheet: merge, open, assign, busy picker.
  perform set_config('request.jwt.claim.sub', v_fm::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', v_fm, 'role', 'authenticated')::text, true);

  select id, number into v_sheet_in, v_num_in from public.create_sheet('in', 'smoke');
  select id into v_line1 from public.add_sheet_line(v_sheet_in, v_sku, v_rack1, 24, true, 12, 2);
  select id into v_line2 from public.add_sheet_line(v_sheet_in, v_sku, v_rack2, 10, false, 1, null);
  select id into v_line3 from public.add_sheet_line(v_sheet_in, v_sku, v_rack1, 12, true, 12, 1);
  if v_line3 <> v_line1 then raise exception 'ASSERT FAILED step 4: merge created a new line'; end if;
  select qty_units, box_count into v_n, v_m from public.sheet_lines where id = v_line1;
  if v_n <> 36 or v_m <> 3 then raise exception 'ASSERT FAILED step 4: merged line is % units / % boxes', v_n, v_m; end if;
  select line_count into v_n from public.sheets where id = v_sheet_in;
  if v_n <> 2 then raise exception 'ASSERT FAILED step 4: line_count is %', v_n; end if;
  perform public.open_sheet(v_sheet_in);
  perform public.assign_sheet(v_sheet_in, v_picker);
  select active_sheet_number into v_t from public.v_picker_status where user_id = v_picker;
  if v_t is distinct from v_num_in then raise exception 'ASSERT FAILED step 4: picker not busy on %', v_num_in; end if;

  select id, number into v_sheet_busy, v_num_busy from public.create_sheet('in', 'smoke-busy');
  perform public.add_sheet_line(v_sheet_busy, v_sku, v_rack2, 5, false, 1, null);
  perform public.open_sheet(v_sheet_busy);
  begin
    perform public.assign_sheet(v_sheet_busy, v_picker);
    raise exception 'ASSERT FAILED step 4: double assign did not raise';
  exception when others then
    if sqlerrm like 'ASSERT FAILED%' then raise; end if;
    -- 011 recoded this to ALREADY_ON (old English: 'is already on').
    if sqlerrm not like '%ALREADY_ON%' and sqlerrm not like '%is already on%' then raise; end if;
  end;

  -- 5. Picker: wrong rack, wrong count, confirm, escalate.
  perform set_config('request.jwt.claim.sub', v_picker::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', v_picker, 'role', 'authenticated')::text, true);

  begin
    perform public.confirm_line(v_line1, v_tok2, 36, 3::smallint);
    raise exception 'ASSERT FAILED step 5: wrong rack did not raise';
  exception when others then
    if sqlerrm like 'ASSERT FAILED%' then raise; end if;
    -- 011 recoded this to WRONG_RACK (old English: 'Wrong rack').
    if sqlerrm not like '%WRONG_RACK%' and sqlerrm not like '%Wrong rack%' then raise; end if;
  end;
  begin
    perform public.confirm_line(v_line1, v_tok1, 30, 3::smallint, '99900000000001');
    raise exception 'ASSERT FAILED step 5: wrong count did not raise';
  exception when others then
    if sqlerrm like 'ASSERT FAILED%' then raise; end if;
    -- 011 recoded this to COUNT_MISMATCH (old English: 'Count mismatch').
    if sqlerrm not like '%COUNT_MISMATCH%' and sqlerrm not like '%Count mismatch%' then raise; end if;
  end;
  -- 017 sandwich: no item barcode → ITEM_REQUIRED, even with a right count.
  begin
    perform public.confirm_line(v_line1, v_tok1, 36, 3::smallint);
    raise exception 'ASSERT FAILED step 5: missing item did not raise';
  exception when others then
    if sqlerrm like 'ASSERT FAILED%' then raise; end if;
    if sqlerrm not like '%ITEM_REQUIRED%' then raise; end if;
  end;
  -- 017 sandwich: close scan of the WRONG rack → CLOSE_RACK_MISMATCH.
  begin
    perform public.confirm_line(v_line1, v_tok1, 36, 3::smallint, '99900000000001', v_tok2);
    raise exception 'ASSERT FAILED step 5: wrong close rack did not raise';
  exception when others then
    if sqlerrm like 'ASSERT FAILED%' then raise; end if;
    if sqlerrm not like '%CLOSE_RACK_MISMATCH%' then raise; end if;
  end;
  perform public.confirm_line(v_line1, v_tok1, 36, 3::smallint, '99900000000001', v_tok1);
  select qty_on_hand into v_n from public.rack_stock where rack_id = v_rack1 and sku_id = v_sku;
  if v_n <> 36 then raise exception 'ASSERT FAILED step 5: SMK-01 on hand is %', v_n; end if;
  select count(*)::integer into v_n from public.movements where sheet_line_id = v_line1;
  if v_n <> 1 then raise exception 'ASSERT FAILED step 5: movements for line is %', v_n; end if;
  select fill_level into v_n from public.racks where id = v_rack1;
  if v_n <> 3 then raise exception 'ASSERT FAILED step 5: fill is %', v_n; end if;
  select status into v_t from public.sheets where id = v_sheet_in;
  if v_t <> 'in_progress' then raise exception 'ASSERT FAILED step 5: sheet is %', v_t; end if;

  select id into v_issue from public.raise_issue(v_line2, 'short_stock', 'smoke short', null, 7);
  select status into v_t from public.sheet_lines where id = v_line2;
  if v_t <> 'escalated' then raise exception 'ASSERT FAILED step 5: line is %', v_t; end if;
  select count(*)::integer into v_n from public.notifications
  where user_id = v_fm and kind = 'line_escalated';
  if v_n < 1 then raise exception 'ASSERT FAILED step 5: no line_escalated for FM'; end if;

  -- 6. FM resolves accepted_count; sheet completes; cancel refused.
  perform set_config('request.jwt.claim.sub', v_fm::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', v_fm, 'role', 'authenticated')::text, true);

  perform public.resolve_issue(v_issue, 'accepted_count');
  select qty_on_hand into v_n from public.rack_stock where rack_id = v_rack2 and sku_id = v_sku;
  if v_n <> 7 then raise exception 'ASSERT FAILED step 6: SMK-02 on hand is %', v_n; end if;
  select status, picked_qty into v_t, v_n from public.sheet_lines where id = v_line2;
  if v_t <> 'done' or v_n <> 7 then raise exception 'ASSERT FAILED step 6: line % picked %', v_t, v_n; end if;
  select status into v_t from public.sheets where id = v_sheet_in;
  if v_t <> 'completed' then raise exception 'ASSERT FAILED step 6: sheet is %', v_t; end if;
  select count(*)::integer into v_n from public.notifications
  where user_id = v_fm and kind = 'sheet_completed';
  if v_n < 1 then raise exception 'ASSERT FAILED step 6: no sheet_completed for FM'; end if;
  begin
    perform public.cancel_sheet(v_sheet_in, 'smoke');
    raise exception 'ASSERT FAILED step 6: cancel of completed did not raise';
  exception when others then
    if sqlerrm like 'ASSERT FAILED%' then raise; end if;
    -- 011 recoded this to SHEET_ALREADY_TERMINAL (old English: 'already completed').
    if sqlerrm not like '%SHEET_ALREADY_TERMINAL%' and sqlerrm not like '%already completed%' then raise; end if;
  end;

  -- 7. OUT sheet: reservation, availability guard, pick, receipt.
  select id, number into v_sheet_out, v_num_out from public.create_sheet('out', 'smoke-out');
  select id into v_oline from public.add_sheet_line(v_sheet_out, v_sku, v_rack1, 30, false, 1, null);
  select qty_reserved into v_n from public.rack_stock where rack_id = v_rack1 and sku_id = v_sku;
  if v_n <> 30 then raise exception 'ASSERT FAILED step 7: reserved is %', v_n; end if;
  select qty_available into v_n from public.v_stock_available where rack_id = v_rack1 and sku_id = v_sku;
  if v_n <> 6 then raise exception 'ASSERT FAILED step 7: available is %', v_n; end if;
  begin
    perform public.add_sheet_line(v_sheet_out, v_sku, v_rack1, 10, false, 1, null);
    raise exception 'ASSERT FAILED step 7: over-reserve did not raise';
  exception when others then
    if sqlerrm like 'ASSERT FAILED%' then raise; end if;
    -- 011 recoded this to ONLY_AVAILABLE (old English: 'Only 6 available on SMK-01').
    if sqlerrm not like '%ONLY_AVAILABLE%' and sqlerrm not like '%Only 6 available on SMK-01%' then raise; end if;
  end;
  perform public.open_sheet(v_sheet_out);
  perform public.assign_sheet(v_sheet_out, v_picker);

  perform set_config('request.jwt.claim.sub', v_picker::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', v_picker, 'role', 'authenticated')::text, true);
  perform public.confirm_line(v_oline, v_tok1, 30, 2::smallint, '99900000000001', v_tok1);
  select qty_on_hand, qty_reserved into v_n, v_m from public.rack_stock where rack_id = v_rack1 and sku_id = v_sku;
  if v_n <> 6 or v_m <> 0 then raise exception 'ASSERT FAILED step 7: on hand % reserved %', v_n, v_m; end if;
  select status into v_t from public.sheets where id = v_sheet_out;
  if v_t <> 'picked' then raise exception 'ASSERT FAILED step 7: sheet is %', v_t; end if;

  perform set_config('request.jwt.claim.sub', v_fm::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', v_fm, 'role', 'authenticated')::text, true);
  select count(*)::integer into v_n from public.notifications
  where user_id = v_fm and kind = 'sheet_picked';
  if v_n < 1 then raise exception 'ASSERT FAILED step 7: no sheet_picked for FM'; end if;
  perform public.confirm_receipt(v_sheet_out);
  select status into v_t from public.sheets where id = v_sheet_out;
  if v_t <> 'completed' then raise exception 'ASSERT FAILED step 7: sheet is %', v_t; end if;

  -- 7.5 Counter mode: FM self-assign + confirm + receipt in one chain.
  -- FM acts as own picker: create OUT, reserve, open, assign self, confirm_line, receipt.
  select id, number into v_sheet_out, v_num_out from public.create_sheet('out', 'smoke-counter');
  select id into v_oline from public.add_sheet_line(v_sheet_out, v_sku, v_rack1, 10, false, 1, null);
  perform public.open_sheet(v_sheet_out);
  perform public.assign_sheet(v_sheet_out, v_fm);
  perform public.confirm_line(v_oline, v_tok1, 10, 2::smallint, '99900000000001', v_tok1);
  select qty_on_hand into v_n from public.rack_stock where rack_id = v_rack1 and sku_id = v_sku;
  if v_n <> 26 then raise exception 'ASSERT FAILED step 7.5: on hand %', v_n; end if;
  select status into v_t from public.sheets where id = v_sheet_out;
  if v_t <> 'picked' then raise exception 'ASSERT FAILED step 7.5: sheet is %', v_t; end if;
  perform public.confirm_receipt(v_sheet_out);
  select status into v_t from public.sheets where id = v_sheet_out;
  if v_t <> 'completed' then raise exception 'ASSERT FAILED step 7.5: sheet not completed %', v_t; end if;

  -- 8. OUT draft cancel releases the reservation.
  select id into v_sheet_out2 from public.create_sheet('out', 'smoke-cancel');
  perform public.add_sheet_line(v_sheet_out2, v_sku, v_rack2, 5, false, 1, null);
  perform public.cancel_sheet(v_sheet_out2, 'smoke');
  select qty_reserved into v_n from public.rack_stock where rack_id = v_rack2 and sku_id = v_sku;
  if v_n <> 0 then raise exception 'ASSERT FAILED step 8: reserved is %', v_n; end if;
  select status into v_t from public.sheets where id = v_sheet_out2;
  if v_t <> 'cancelled' then raise exception 'ASSERT FAILED step 8: sheet is %', v_t; end if;

  -- 9. Catalog request → approve → duplicate blocked.
  select id into v_req from public.request_catalog_item('99900000000002', 'Smoke Two', null, 6, 'smoke');
  select count(*)::integer into v_n from public.notifications
  where user_id = v_admin and kind = 'catalog_request';
  if v_n < 1 then raise exception 'ASSERT FAILED step 9: no catalog_request for admin'; end if;

  perform set_config('request.jwt.claim.sub', v_admin::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);
  -- 012 changed approve to (request, rack_ids, name, sku_code, pack_qty):
  -- approve onto SMK-01 so the new SKU lands linked.
  select id into v_sku2 from public.approve_catalog_request(v_req, array[v_rack1]::uuid[], 'Smoke Two Renamed', null, null);
  select name, pack_qty into v_t, v_n from public.skus where id = v_sku2;
  if v_t <> 'Smoke Two Renamed' or v_n <> 6 then raise exception 'ASSERT FAILED step 9: sku % pack %', v_t, v_n; end if;
  select status into v_t from public.catalog_requests where id = v_req;
  if v_t <> 'approved' then raise exception 'ASSERT FAILED step 9: request is %', v_t; end if;
  select count(*)::integer into v_n from public.notifications
  where user_id = v_fm and kind = 'catalog_approved';
  if v_n < 1 then raise exception 'ASSERT FAILED step 9: no catalog_approved for FM'; end if;

  perform set_config('request.jwt.claim.sub', v_fm::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', v_fm, 'role', 'authenticated')::text, true);
  begin
    perform public.request_catalog_item('99900000000002', 'Smoke Two Again', null, 6, 'smoke');
    raise exception 'ASSERT FAILED step 9: duplicate request did not raise';
  exception when others then
    if sqlerrm like 'ASSERT FAILED%' then raise; end if;
    -- 011 recoded this to IN_CATALOG (old English: 'Already in catalog').
    if sqlerrm not like '%IN_CATALOG%' and sqlerrm not like '%Already in catalog%' then raise; end if;
  end;

  -- 10. Mixed parcel (016): exact-count seal, sealed-refusal.
  -- Still the FM. Three DISTINCT (sku, rack, pack) rows so nothing merges:
  -- parcel progress counts ROWS (one Add = one inner box).
  select id into v_sheet_parcel from public.create_sheet('in', 'smoke-parcel');
  perform public.add_parcel_line(v_sheet_parcel, v_sku, v_rack1, 5, false, 1, null, 'SMK-P1', 3);
  perform public.add_parcel_line(v_sheet_parcel, v_sku, v_rack2, 7, false, 1, null, 'SMK-P1', 3);
  begin
    perform public.seal_parcel(v_sheet_parcel, 'SMK-P1');
    raise exception 'ASSERT FAILED step 10: short seal did not raise';
  exception when others then
    if sqlerrm like 'ASSERT FAILED%' then raise; end if;
    if sqlerrm not like '%PARCEL_COUNT%' then raise; end if;
  end;
  perform public.add_parcel_line(v_sheet_parcel, v_sku, v_rack1, 12, true, 12, 1, 'SMK-P1', 3);
  select public.seal_parcel(v_sheet_parcel, 'SMK-P1') into v_parcel_n;
  if v_parcel_n <> 3 then raise exception 'ASSERT FAILED step 10: sealed %', v_parcel_n; end if;
  select count(*)::integer into v_n from public.sheet_lines
  where sheet_id = v_sheet_parcel and parcel_id = 'SMK-P1' and parcel_sealed;
  if v_n <> 3 then raise exception 'ASSERT FAILED step 10: sealed rows %', v_n; end if;
  begin
    perform public.add_parcel_line(v_sheet_parcel, v_sku, v_rack2, 1, false, 1, null, 'SMK-P1', 3);
    raise exception 'ASSERT FAILED step 10: sealed parcel accepted a line';
  exception when others then
    if sqlerrm like 'ASSERT FAILED%' then raise; end if;
    if sqlerrm not like '%PARCEL_SEALED%' then raise; end if;
  end;

  -- 11. Summary. This exception rolls everything back.
  select count(*)::integer into v_moves from public.movements
  where sheet_id in (v_sheet_in, v_sheet_out, v_sheet_out2);
  select count(*)::integer into v_notifs from public.notifications
  where user_id in (v_fm, v_picker);
  v_summary := format('IN %s completed, OUT %s completed, %s movements, %s notifications',
    v_num_in, v_num_out, v_moves, v_notifs);
  raise exception 'SMOKE OK: %', v_summary;
end;
$$;
