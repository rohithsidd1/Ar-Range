-- InWhen 007 smoke: adjust_stock up / down / refuse below reserved.
-- Rolls everything back: ends with raise exception 'SMOKE OK'.
do $$
declare
  v_admin uuid;
  v_godown uuid;
  v_rack uuid;
  v_sku uuid;
  v_move public.movements;
  v_on_hand integer;
begin
  select id into v_admin from public.profiles
  where active = true and role_template = 'admin'
  order by created_at limit 1;
  if v_admin is null then raise exception 'SMOKE SETUP: no admin profile'; end if;
  select godown_id into v_godown from public.profiles where id = v_admin;

  perform set_config('request.jwt.claim.sub', v_admin::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);

  insert into public.racks (godown_id, code, zone, created_by)
  values (v_godown, 'ADJ-01', 'Z', v_admin) returning id into v_rack;
  insert into public.skus (godown_id, barcode, sku_code, name, pack_qty, created_by)
  values (v_godown, '99900000000701', 'ADJ-ITEM-1', 'ADJ-ITEM', 1, v_admin)
  returning id into v_sku;
  insert into public.rack_stock (godown_id, rack_id, sku_id, qty_on_hand, qty_reserved)
  values (v_godown, v_rack, v_sku, 10, 2);

  -- Adjust up: 10 -> 15.
  select * into v_move from public.adjust_stock(v_rack, v_sku, 15, 'recount found more');
  if v_move.qty <> 5 or v_move.qty_before <> 10 or v_move.qty_after <> 15 then
    raise exception 'ASSERT FAILED adjust up: qty % before % after %', v_move.qty, v_move.qty_before, v_move.qty_after;
  end if;
  if v_move.type <> 'adjust' or v_move.note <> 'Adjust: recount found more' then
    raise exception 'ASSERT FAILED adjust up metadata: % %', v_move.type, v_move.note;
  end if;
  if v_move.session_id is not null or v_move.sheet_id is not null then
    raise exception 'ASSERT FAILED adjust up links must be null';
  end if;

  -- Adjust down: 15 -> 12.
  select * into v_move from public.adjust_stock(v_rack, v_sku, 12, 'damaged units removed');
  if v_move.qty <> 3 or v_move.qty_before <> 15 or v_move.qty_after <> 12 then
    raise exception 'ASSERT FAILED adjust down: qty % before % after %', v_move.qty, v_move.qty_before, v_move.qty_after;
  end if;

  -- Refuse below reserved (reserved = 2, ask 1).
  begin
    perform public.adjust_stock(v_rack, v_sku, 1, 'oops under reserved');
    raise exception 'ASSERT FAILED refuse below reserved did not raise';
  exception when others then
    if sqlerrm like 'ASSERT FAILED%' then raise; end if;
    -- 011 recoded this to BELOW_RESERVED (old English: 'Cannot go below 2 reserved units on ADJ-01').
    if sqlerrm not like '%BELOW_RESERVED%' and sqlerrm not like '%Cannot go below 2 reserved units on ADJ-01%' then raise; end if;
  end;

  -- Refuse negative.
  begin
    perform public.adjust_stock(v_rack, v_sku, -1, 'negative test');
    raise exception 'ASSERT FAILED negative did not raise';
  exception when others then
    if sqlerrm like 'ASSERT FAILED%' then raise; end if;
    -- 011 recoded this to COUNT_NEGATIVE (old English: 'Count cannot be negative').
    if sqlerrm not like '%COUNT_NEGATIVE%' and sqlerrm not like '%Count cannot be negative%' then raise; end if;
  end;

  -- Refuse no-change.
  begin
    perform public.adjust_stock(v_rack, v_sku, 12, 'same count test');
    raise exception 'ASSERT FAILED no-change did not raise';
  exception when others then
    if sqlerrm like 'ASSERT FAILED%' then raise; end if;
    -- 011 recoded this to NOTHING_TO_CHANGE (old English: 'Nothing to change').
    if sqlerrm not like '%NOTHING_TO_CHANGE%' and sqlerrm not like '%Nothing to change%' then raise; end if;
  end;

  -- Refuse short reason.
  begin
    perform public.adjust_stock(v_rack, v_sku, 13, 'ab');
    raise exception 'ASSERT FAILED short reason did not raise';
  exception when others then
    if sqlerrm like 'ASSERT FAILED%' then raise; end if;
    -- 011 recoded this to REASON_REQUIRED (old English: 'Reason is required').
    if sqlerrm not like '%REASON_REQUIRED%' and sqlerrm not like '%Reason is required%' then raise; end if;
  end;

  select qty_on_hand into v_on_hand from public.rack_stock
  where rack_id = v_rack and sku_id = v_sku;
  if v_on_hand <> 12 then raise exception 'ASSERT FAILED final on_hand %', v_on_hand; end if;

  raise exception 'SMOKE OK: adjust up, adjust down, refuse below reserved';
end;
$$;
