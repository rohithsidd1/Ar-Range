-- InWhen migration 017 — pick sandwich (rack → item → count → rack).
-- Run AFTER 016. Fully additive + idempotent: safe to re-run whole.
--
-- The picker must prove FOUR things to confirm a line:
--   1. open rack scan  = the line's rack (existing p_rack_token check)
--   2. item scan       = the line's barcode (p_item_barcode now MANDATORY)
--   3. count           = the line's qty (existing check)
--   4. close rack scan = the SAME rack again (new p_close_token)
--
-- Strict by design: a caller that sends no item barcode or no close token
-- FAILS CLOSED (ITEM_REQUIRED / CLOSE_RACK_REQUIRED). Old app builds therefore
-- cannot confirm after this deploys — the safe direction for a fleet the
-- godown controls. 006_smoke's confirm_line calls were updated for this.

-- The old 5-arg shape MUST go: Postgres would otherwise keep it as a live
-- overload and any caller sending 5 args (old app builds included) would
-- sail past every new gate. After the drop, a 5-arg call fails CLOSED with
-- "function does not exist". 4-arg positional calls (006_smoke) still
-- resolve against the two defaults below.
drop function if exists public.confirm_line(uuid, uuid, integer, smallint, text);

create or replace function public.confirm_line(
  p_line uuid,
  p_rack_token uuid,
  p_counted_qty integer,
  p_fill_level smallint,
  p_item_barcode text default null,
  p_close_token uuid default null
)
returns public.sheet_lines
language plpgsql
security definer
set search_path = public
as $$
declare
  me public.profiles;
  v_line public.sheet_lines;
  v_sheet public.sheets;
  v_rack public.racks;
  v_stock public.rack_stock;
  v_before integer;
  v_after integer;
  v_move public.movements;
  v_final public.sheets;
  v_bl_item public.backlog_items;
  v_bl_remaining integer;
begin
  me := public.current_profile();
  if me is null or not me.active then
    raise exception using message = 'NOT_SIGNED_IN', detail = '{}', errcode = 'P0001';
  end if;
  if not public.has_perm('pick_sheet') then
    raise exception using message = 'MISSING_PERM',
      detail = jsonb_build_object('perm', 'pick_sheet')::text, errcode = 'P0001';
  end if;

  select * into v_line from public.sheet_lines where id = p_line;
  if v_line.id is null then
    raise exception using message = 'UNKNOWN_LINE', detail = '{}', errcode = 'P0001';
  end if;
  select * into v_sheet from public.sheets where id = v_line.sheet_id for update;
  if v_sheet.godown_id <> me.godown_id then
    raise exception using message = 'UNKNOWN_SHEET', detail = '{}', errcode = 'P0001';
  end if;
  if v_sheet.assigned_to is distinct from me.id then
    raise exception using message = 'NOT_YOUR_SHEET', detail = '{}', errcode = 'P0001';
  end if;
  if v_sheet.status not in ('assigned', 'in_progress') then
    raise exception using message = 'SHEET_STATUS',
      detail = jsonb_build_object('status', v_sheet.status)::text, errcode = 'P0001';
  end if;

  select * into v_line from public.sheet_lines where id = p_line for update;
  if v_line.status <> 'pending' then
    raise exception using message = 'LINE_ALREADY_DONE',
      detail = jsonb_build_object('status', v_line.status)::text, errcode = 'P0001';
  end if;

  -- Gate 1: open rack scan is this line's rack.
  select * into v_rack from public.racks where id = v_line.rack_id;
  if p_rack_token is distinct from v_rack.qr_token then
    raise exception using message = 'WRONG_RACK',
      detail = jsonb_build_object('rack', v_line.rack_code)::text, errcode = 'P0001';
  end if;

  -- Gate 2: item scan is MANDATORY and must be this line's item. A null
  -- barcode means the picker never scanned the item — refused, not ignored.
  if p_item_barcode is null or btrim(p_item_barcode) = '' then
    raise exception using message = 'ITEM_REQUIRED', detail = '{}', errcode = 'P0001';
  end if;
  if p_item_barcode <> v_line.barcode then
    raise exception using message = 'WRONG_ITEM',
      detail = jsonb_build_object('item', v_line.sku_name)::text, errcode = 'P0001';
  end if;

  -- Gate 3: counted qty matches the sheet.
  if p_counted_qty is distinct from v_line.qty_units then
    raise exception using message = 'COUNT_MISMATCH',
      detail = jsonb_build_object('sheet', v_line.qty_units, 'counted', p_counted_qty)::text,
      errcode = 'P0001';
  end if;

  -- Gate 4: close rack scan is MANDATORY and must be the SAME rack the line
  -- was opened at — the picker physically returned to the rack after placing.
  if p_close_token is null then
    raise exception using message = 'CLOSE_RACK_REQUIRED', detail = '{}', errcode = 'P0001';
  end if;
  if p_close_token is distinct from v_rack.qr_token then
    raise exception using message = 'CLOSE_RACK_MISMATCH',
      detail = jsonb_build_object('rack', v_line.rack_code)::text, errcode = 'P0001';
  end if;

  if p_fill_level is null or p_fill_level < 0 or p_fill_level > 4 then
    raise exception using message = 'FILL_REQUIRED', detail = '{}', errcode = 'P0001';
  end if;

  insert into public.rack_stock (godown_id, rack_id, sku_id, qty_on_hand)
  values (me.godown_id, v_line.rack_id, v_line.sku_id, 0)
  on conflict (rack_id, sku_id) do nothing;
  select * into v_stock from public.rack_stock
  where rack_id = v_line.rack_id and sku_id = v_line.sku_id for update;
  v_before := v_stock.qty_on_hand;

  if v_sheet.type = 'in' then
    v_after := v_before + v_line.qty_units;
    update public.rack_stock
      set qty_on_hand = v_after
      where rack_id = v_line.rack_id and sku_id = v_line.sku_id;
  else
    if v_before < v_line.qty_units or v_stock.qty_reserved < v_line.qty_units then
      raise exception using message = 'STOCK_CHANGED',
        detail = jsonb_build_object('avail', v_before, 'rack', v_line.rack_code)::text,
        errcode = 'P0001';
    end if;
    v_after := v_before - v_line.qty_units;
    update public.rack_stock
      set qty_on_hand = qty_on_hand - v_line.qty_units,
          qty_reserved = qty_reserved - v_line.qty_units
      where rack_id = v_line.rack_id and sku_id = v_line.sku_id;
  end if;

  insert into public.movements (
    godown_id, rack_id, sku_id, barcode, sku_name, rack_code, actor_name,
    type, qty, qty_before, qty_after, pack_mode, actor_id, session_id,
    sheet_id, sheet_line_id, note
  ) values (
    me.godown_id, v_line.rack_id, v_line.sku_id,
    v_line.barcode, v_line.sku_name, v_line.rack_code, me.full_name,
    v_sheet.type::text::public.move_type, v_line.qty_units,
    v_before, v_after, v_line.pack_mode, me.id, null,
    v_sheet.id, v_line.id,
    v_sheet.number || ' · line ' || v_line.position
  ) returning * into v_move;

  update public.sheet_lines
    set status = 'done', picked_qty = v_line.qty_units,
        confirmed_at = now(), confirmed_by = me.id,
        movement_id = v_move.id
    where id = p_line
    returning * into v_line;

  if v_sheet.type = 'in' and v_line.backlog_item_id is not null then
    select * into v_bl_item from public.backlog_items where id = v_line.backlog_item_id for update;
    if v_bl_item.id is not null then
      select v_bl_item.qty_units
        - coalesce((
            select sum(l2.qty_units) from public.sheet_lines l2
            where l2.backlog_item_id = v_bl_item.id and l2.status <> 'cancelled'
          ), 0)
        - coalesce((
            select sum(m2.qty) from public.movements m2
            where m2.type = 'backlog_out'
              and m2.sheet_line_id = v_bl_item.source_line_id
              and m2.sku_id = v_bl_item.sku_id
              and m2.note like 'Write-off:%'
          ), 0)
        into v_bl_remaining;
      insert into public.movements (
        godown_id, rack_id, sku_id, barcode, sku_name, rack_code, actor_name,
        type, qty, qty_before, qty_after, pack_mode, actor_id, session_id,
        sheet_id, sheet_line_id, note
      ) values (
        me.godown_id, null, v_line.sku_id,
        v_line.barcode, v_line.sku_name, 'DESK', me.full_name,
        'backlog_out', v_line.qty_units,
        v_bl_remaining + v_line.qty_units, v_bl_remaining,
        false, me.id, null,
        v_sheet.id, v_line.id,
        v_sheet.number || ' · line ' || v_line.position || ' · from desk'
      );
      if v_bl_remaining <= 0 then
        update public.backlog_items
          set status = 'reissued'
          where id = v_bl_item.id and status = 'held';
      end if;
      if v_bl_item.received_by is not null and v_bl_item.received_by <> me.id then
        perform public.notify_user(
          v_bl_item.received_by, 'backlog_reissued',
          'Back on the shelf: ' || v_bl_item.sku_name,
          v_sheet.number || ' · ' || v_line.qty_units || ' ' || v_bl_item.sku_name || ' · ' || v_line.rack_code,
          v_sheet.id, v_line.id, null, null,
          jsonb_build_object('item', v_bl_item.sku_name, 'qty', v_line.qty_units,
            'rack', v_line.rack_code, 'number', v_sheet.number));
      end if;
    end if;
  end if;

  update public.racks
    set fill_level = p_fill_level, fill_updated_at = now(), fill_updated_by = me.id
    where id = v_line.rack_id
    returning * into v_rack;

  if v_sheet.status = 'assigned' then
    update public.sheets
      set status = 'in_progress', started_at = coalesce(started_at, now())
      where id = v_sheet.id;
  end if;

  perform public.log_sheet_event(
    v_sheet.id, p_line, me.id, 'line_confirmed',
    jsonb_build_object(
      'qty', v_line.qty_units, 'rack_code', v_line.rack_code,
      'movement_id', v_move.id, 'fill_level', p_fill_level,
      'item_verified', true, 'close_verified', true));

  update public.profiles set last_seen_at = now() where id = me.id;

  v_final := public.finalize_sheet_if_done(v_sheet.id, me.id);

  select * into v_line from public.sheet_lines where id = p_line;
  return v_line;
end;
$$;

grant execute on function public.confirm_line(uuid, uuid, integer, smallint, text, uuid) to authenticated;

notify pgrst, 'reload schema';
