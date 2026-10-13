-- InWhen migration 016 — mixed parcel (big outer box, many inner boxes).
-- Run AFTER 014/015. Fully additive + idempotent: safe to re-run whole.
--
-- Semantics (locked): parcel_expected = number of INNER SCANS (each Add = 1
-- inner box, regardless of its units). Progress = count(lines of parcel).
-- Sealed only when count == expected. Nothing merges across parcels.

-- ---- 1. Columns ----
alter table public.sheet_lines
  add column if not exists parcel_id text;
alter table public.sheet_lines
  add column if not exists parcel_expected integer
  check (parcel_expected is null or parcel_expected >= 1);
alter table public.sheet_lines
  add column if not exists parcel_sealed boolean not null default false;

create index if not exists sheet_lines_parcel_idx
  on public.sheet_lines (sheet_id, parcel_id)
  where parcel_id is not null;

-- ---- 2. add_sheet_line: same 7-arg signature, parcel-safe ----
-- Single-box lines only ever merge with other single-box lines.
-- Parcel lines are written by add_parcel_line below, never here.
create or replace function public.add_sheet_line(
  p_sheet uuid,
  p_sku uuid,
  p_rack uuid,
  p_qty_units integer,
  p_pack_mode boolean,
  p_pack_qty integer,
  p_box_count integer
)
returns public.sheet_lines
language plpgsql
security definer
set search_path = public
as $$
declare
  me public.profiles;
  v_sheet public.sheets;
  v_sku public.skus;
  v_rack public.racks;
  v_creator public.profiles;
  v_line public.sheet_lines;
  v_merged boolean := false;
  v_pos integer;
  v_stock public.rack_stock;
  v_avail integer;
  v_linked boolean;
  v_override boolean;
begin
  me := public.current_profile();
  if me is null or not me.active then
    raise exception using message = 'NOT_SIGNED_IN', detail = '{}', errcode = 'P0001';
  end if;
  if not public.has_perm('create_sheet') then
    raise exception using message = 'MISSING_PERM',
      detail = jsonb_build_object('perm', 'create_sheet')::text, errcode = 'P0001';
  end if;

  select * into v_sheet from public.sheets where id = p_sheet for update;
  if v_sheet.id is null or v_sheet.godown_id <> me.godown_id then
    raise exception using message = 'UNKNOWN_SHEET', detail = '{}', errcode = 'P0001';
  end if;
  if v_sheet.created_by <> me.id
     and not public.has_perm('manage_users')
     and not public.has_perm('approve_catalog')
  then
    select * into v_creator from public.profiles where id = v_sheet.created_by;
    raise exception using message = 'ONLY_EDIT_OWN_SHEET',
      detail = jsonb_build_object('name', v_creator.full_name)::text, errcode = 'P0001';
  end if;
  if v_sheet.status not in ('draft', 'open') then
    raise exception using message = 'CANNOT_EDIT_SHEET',
      detail = jsonb_build_object('status', v_sheet.status)::text, errcode = 'P0001';
  end if;

  select * into v_sku from public.skus
  where id = p_sku and godown_id = me.godown_id;
  if v_sku.id is null then
    raise exception using message = 'UNKNOWN_ITEM', detail = '{}', errcode = 'P0001';
  end if;

  select * into v_rack from public.racks
  where id = p_rack and godown_id = me.godown_id;
  if v_rack.id is null or v_rack.archived_at is not null then
    raise exception using message = 'UNKNOWN_RACK', detail = '{}', errcode = 'P0001';
  end if;

  if v_sheet.type = 'in' then
    select
      exists (
        select 1 from public.sku_racks sr
        where sr.sku_id = v_sku.id and sr.rack_id = v_rack.id
      ),
      exists (
        select 1 from public.sku_rack_overrides so
        where so.sheet_id = v_sheet.id
          and so.sku_id = v_sku.id
          and so.rack_id = v_rack.id
      )
    into v_linked, v_override;
    if not v_linked and not v_override then
      raise exception using message = 'RACK_NOT_LINKED',
        detail = jsonb_build_object('rack', v_rack.code, 'item', v_sku.name)::text,
        errcode = 'P0001';
    end if;
  end if;

  if p_qty_units is null or p_qty_units < 1 then
    raise exception using message = 'QTY_MIN', detail = '{}', errcode = 'P0001';
  end if;
  if p_pack_qty is null or p_pack_qty < 1 then
    raise exception using message = 'PACK_MIN', detail = '{}', errcode = 'P0001';
  end if;
  if coalesce(p_pack_mode, false) then
    if p_box_count is null or p_box_count < 1 then
      raise exception using message = 'BOX_MIN', detail = '{}', errcode = 'P0001';
    end if;
    if p_qty_units <> p_box_count * p_pack_qty then
      raise exception using message = 'PACK_MATH', detail = '{}', errcode = 'P0001';
    end if;
  end if;

  if v_sheet.type = 'out' then
    insert into public.rack_stock (godown_id, rack_id, sku_id, qty_on_hand)
    values (me.godown_id, v_rack.id, v_sku.id, 0)
    on conflict (rack_id, sku_id) do nothing;
    select * into v_stock from public.rack_stock
    where rack_id = v_rack.id and sku_id = v_sku.id for update;
    v_avail := v_stock.qty_on_hand - v_stock.qty_reserved;
    if v_avail < p_qty_units then
      raise exception using message = 'ONLY_AVAILABLE',
        detail = jsonb_build_object('avail', v_avail, 'rack', v_rack.code)::text, errcode = 'P0001';
    end if;
    update public.rack_stock
      set qty_reserved = qty_reserved + p_qty_units
      where rack_id = v_rack.id and sku_id = v_sku.id;
  end if;

  -- Parcel-safe: single lines merge ONLY with single lines.
  select * into v_line from public.sheet_lines
  where sheet_id = p_sheet
    and status = 'pending'
    and parcel_id is null
    and sku_id = p_sku
    and rack_id = p_rack
    and pack_mode = coalesce(p_pack_mode, false)
    and pack_qty = p_pack_qty
  for update;

  if v_line.id is not null then
    update public.sheet_lines
      set qty_units = qty_units + p_qty_units,
          box_count = case
            when coalesce(p_pack_mode, false) then coalesce(box_count, 0) + p_box_count
            else box_count
          end
      where id = v_line.id
      returning * into v_line;
    v_merged := true;
  else
    select coalesce(max(position), 0) + 1 into v_pos
    from public.sheet_lines where sheet_id = p_sheet;
    insert into public.sheet_lines (
      godown_id, sheet_id, position, sku_id, rack_id,
      barcode, sku_name, rack_code,
      qty_units, pack_mode, pack_qty, box_count, status,
      parcel_id, parcel_expected, parcel_sealed
    ) values (
      me.godown_id, p_sheet, v_pos, v_sku.id, v_rack.id,
      v_sku.barcode, v_sku.name, v_rack.code,
      p_qty_units, coalesce(p_pack_mode, false), p_pack_qty,
      case when coalesce(p_pack_mode, false) then p_box_count else null end,
      'pending',
      null, null, false
    ) returning * into v_line;
  end if;

  update public.sheets s
    set line_count = t.c, unit_count = t.u
    from (
      select count(*)::integer as c, coalesce(sum(qty_units), 0)::integer as u
      from public.sheet_lines
      where sheet_id = p_sheet and status = 'pending'
    ) t
    where s.id = p_sheet;

  perform public.log_sheet_event(
    p_sheet, v_line.id, me.id, 'line_added',
    jsonb_build_object(
      'sku_id', v_sku.id, 'rack_code', v_rack.code,
      'qty_units', p_qty_units, 'merged', v_merged));

  if v_sheet.type = 'in' and v_override and not v_linked then
    perform public.log_sheet_event(
      p_sheet, v_line.id, me.id, 'rack_override_used',
      jsonb_build_object(
        'sku_id', v_sku.id, 'rack_code', v_rack.code,
        'qty_units', p_qty_units));
  end if;

  return v_line;
end;
$$;

-- ---- 3. add_parcel_line: inner boxes of one outer box ----
-- Same guards as add_sheet_line (IN only in practice), but merges ONLY
-- within the same parcel_id, so two parcels never collapse into one line.
create or replace function public.add_parcel_line(
  p_sheet uuid,
  p_sku uuid,
  p_rack uuid,
  p_qty_units integer,
  p_pack_mode boolean,
  p_pack_qty integer,
  p_box_count integer,
  p_parcel_id text,
  p_parcel_expected integer
)
returns public.sheet_lines
language plpgsql
security definer
set search_path = public
as $$
declare
  me public.profiles;
  v_sheet public.sheets;
  v_sku public.skus;
  v_rack public.racks;
  v_creator public.profiles;
  v_line public.sheet_lines;
  v_merged boolean := false;
  v_pos integer;
  v_linked boolean;
  v_override boolean;
  v_count integer;
begin
  me := public.current_profile();
  if me is null or not me.active then
    raise exception using message = 'NOT_SIGNED_IN', detail = '{}', errcode = 'P0001';
  end if;
  if not public.has_perm('create_sheet') then
    raise exception using message = 'MISSING_PERM',
      detail = jsonb_build_object('perm', 'create_sheet')::text, errcode = 'P0001';
  end if;
  if p_parcel_id is null or btrim(p_parcel_id) = '' then
    raise exception using message = 'PARCEL_ID', detail = '{}', errcode = 'P0001';
  end if;
  if p_parcel_expected is null or p_parcel_expected < 1 then
    raise exception using message = 'PARCEL_COUNT', detail = '{}', errcode = 'P0001';
  end if;

  select * into v_sheet from public.sheets where id = p_sheet for update;
  if v_sheet.id is null or v_sheet.godown_id <> me.godown_id then
    raise exception using message = 'UNKNOWN_SHEET', detail = '{}', errcode = 'P0001';
  end if;
  if v_sheet.type <> 'in' then
    raise exception using message = 'PARCEL_IN_ONLY', detail = '{}', errcode = 'P0001';
  end if;
  if v_sheet.created_by <> me.id
     and not public.has_perm('manage_users')
     and not public.has_perm('approve_catalog')
  then
    select * into v_creator from public.profiles where id = v_sheet.created_by;
    raise exception using message = 'ONLY_EDIT_OWN_SHEET',
      detail = jsonb_build_object('name', v_creator.full_name)::text, errcode = 'P0001';
  end if;
  if v_sheet.status not in ('draft', 'open') then
    raise exception using message = 'CANNOT_EDIT_SHEET',
      detail = jsonb_build_object('status', v_sheet.status)::text, errcode = 'P0001';
  end if;

  select * into v_sku from public.skus
  where id = p_sku and godown_id = me.godown_id;
  if v_sku.id is null then
    raise exception using message = 'UNKNOWN_ITEM', detail = '{}', errcode = 'P0001';
  end if;

  select * into v_rack from public.racks
  where id = p_rack and godown_id = me.godown_id;
  if v_rack.id is null or v_rack.archived_at is not null then
    raise exception using message = 'UNKNOWN_RACK', detail = '{}', errcode = 'P0001';
  end if;

  select
    exists (
      select 1 from public.sku_racks sr
      where sr.sku_id = v_sku.id and sr.rack_id = v_rack.id
    ),
    exists (
      select 1 from public.sku_rack_overrides so
      where so.sheet_id = v_sheet.id
        and so.sku_id = v_sku.id
        and so.rack_id = v_rack.id
    )
  into v_linked, v_override;
  if not v_linked and not v_override then
    raise exception using message = 'RACK_NOT_LINKED',
      detail = jsonb_build_object('rack', v_rack.code, 'item', v_sku.name)::text,
      errcode = 'P0001';
  end if;

  if p_qty_units is null or p_qty_units < 1 then
    raise exception using message = 'QTY_MIN', detail = '{}', errcode = 'P0001';
  end if;
  if p_pack_qty is null or p_pack_qty < 1 then
    raise exception using message = 'PACK_MIN', detail = '{}', errcode = 'P0001';
  end if;
  if coalesce(p_pack_mode, false) then
    if p_box_count is null or p_box_count < 1 then
      raise exception using message = 'BOX_MIN', detail = '{}', errcode = 'P0001';
    end if;
    if p_qty_units <> p_box_count * p_pack_qty then
      raise exception using message = 'PACK_MATH', detail = '{}', errcode = 'P0001';
    end if;
  end if;

  -- A sealed parcel is closed: no more inners.
  select count(*) into v_count from public.sheet_lines
  where sheet_id = p_sheet and parcel_id = p_parcel_id and parcel_sealed;
  if v_count > 0 then
    raise exception using message = 'PARCEL_SEALED',
      detail = jsonb_build_object('parcel', p_parcel_id)::text, errcode = 'P0001';
  end if;

  -- Parcel capacity: parcel line ROWS (one Add = one inner box) <= expected.
  -- Same-SKU merges inside a parcel keep row count stable, so this is the
  -- hard over-fill guard: a new row past expected is refused.
  select * into v_line from public.sheet_lines
  where sheet_id = p_sheet
    and status = 'pending'
    and parcel_id = p_parcel_id
    and sku_id = p_sku
    and rack_id = p_rack
    and pack_mode = coalesce(p_pack_mode, false)
    and pack_qty = p_pack_qty
  for update;

  if v_line.id is not null then
    update public.sheet_lines
      set qty_units = qty_units + p_qty_units,
          box_count = case
            when coalesce(p_pack_mode, false) then coalesce(box_count, 0) + p_box_count
            else box_count
          end
      where id = v_line.id
      returning * into v_line;
    v_merged := true;
  else
    select count(*) into v_count from public.sheet_lines
    where sheet_id = p_sheet and parcel_id = p_parcel_id and status = 'pending';
    if v_count >= p_parcel_expected then
      raise exception using message = 'PARCEL_FULL',
        detail = jsonb_build_object('parcel', p_parcel_id, 'expected', p_parcel_expected)::text,
        errcode = 'P0001';
    end if;
    select coalesce(max(position), 0) + 1 into v_pos
    from public.sheet_lines where sheet_id = p_sheet;
    insert into public.sheet_lines (
      godown_id, sheet_id, position, sku_id, rack_id,
      barcode, sku_name, rack_code,
      qty_units, pack_mode, pack_qty, box_count, status,
      parcel_id, parcel_expected, parcel_sealed
    ) values (
      me.godown_id, p_sheet, v_pos, v_sku.id, v_rack.id,
      v_sku.barcode, v_sku.name, v_rack.code,
      p_qty_units, coalesce(p_pack_mode, false), p_pack_qty,
      case when coalesce(p_pack_mode, false) then p_box_count else null end,
      'pending',
      p_parcel_id, p_parcel_expected, false
    ) returning * into v_line;
  end if;

  update public.sheets s
    set line_count = t.c, unit_count = t.u
    from (
      select count(*)::integer as c, coalesce(sum(qty_units), 0)::integer as u
      from public.sheet_lines
      where sheet_id = p_sheet and status = 'pending'
    ) t
    where s.id = p_sheet;

  perform public.log_sheet_event(
    p_sheet, v_line.id, me.id, 'line_added',
    jsonb_build_object(
      'sku_id', v_sku.id, 'rack_code', v_rack.code,
      'qty_units', p_qty_units, 'merged', v_merged,
      'parcel', p_parcel_id));

  return v_line;
end;
$$;

-- ---- 4. seal_parcel: exact-count gate, the 100% rule ----
create or replace function public.seal_parcel(
  p_sheet uuid,
  p_parcel_id text
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  me public.profiles;
  v_sheet public.sheets;
  v_expected integer;
  v_count integer;
begin
  me := public.current_profile();
  if me is null or not me.active then
    raise exception using message = 'NOT_SIGNED_IN', detail = '{}', errcode = 'P0001';
  end if;
  if not public.has_perm('create_sheet') then
    raise exception using message = 'MISSING_PERM',
      detail = jsonb_build_object('perm', 'create_sheet')::text, errcode = 'P0001';
  end if;
  if p_parcel_id is null or btrim(p_parcel_id) = '' then
    raise exception using message = 'PARCEL_ID', detail = '{}', errcode = 'P0001';
  end if;
  select * into v_sheet from public.sheets where id = p_sheet for update;
  if v_sheet.id is null or v_sheet.godown_id <> me.godown_id then
    raise exception using message = 'UNKNOWN_SHEET', detail = '{}', errcode = 'P0001';
  end if;
  if v_sheet.status not in ('draft', 'open') then
    raise exception using message = 'CANNOT_EDIT_SHEET',
      detail = jsonb_build_object('status', v_sheet.status)::text, errcode = 'P0001';
  end if;

  select max(parcel_expected) into v_expected from public.sheet_lines
  where sheet_id = p_sheet and parcel_id = p_parcel_id and status = 'pending';
  if v_expected is null then
    raise exception using message = 'PARCEL_EMPTY',
      detail = jsonb_build_object('parcel', p_parcel_id)::text, errcode = 'P0001';
  end if;
  select count(*) into v_count from public.sheet_lines
  where sheet_id = p_sheet and parcel_id = p_parcel_id and status = 'pending';
  if v_count <> v_expected then
    raise exception using message = 'PARCEL_COUNT',
      detail = jsonb_build_object('parcel', p_parcel_id, 'expected', v_expected, 'count', v_count)::text,
      errcode = 'P0001';
  end if;

  update public.sheet_lines
  set parcel_sealed = true
  where sheet_id = p_sheet and parcel_id = p_parcel_id and status = 'pending';

  perform public.log_sheet_event(
    p_sheet, null, me.id, 'line_added',
    jsonb_build_object('parcel', p_parcel_id, 'sealed', true, 'count', v_count));

  return v_count;
end;
$$;

-- ---- 5. poll_changes: carry the parcel columns ----
create or replace function public.poll_changes(p_since timestamptz)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_godown uuid := public.current_godown_id();
  v_me uuid := auth.uid();
begin
  if v_me is null then
    raise exception 'NOT_SIGNED_IN';
  end if;
  if v_godown is null then
    raise exception 'NOT_SIGNED_IN';
  end if;
  return jsonb_build_object(
    'sheets', coalesce((select jsonb_agg(s) from (
      select s.id, s.godown_id, s.type, s.number, s.status, s.created_by, s.assigned_to,
        s.assigned_at, s.started_at, s.picked_at, s.completed_at, s.completed_by,
        s.cancelled_at, s.cancelled_by, s.cancel_reason, s.note, s.created_at, s.updated_at
      from public.sheets s where s.godown_id = v_godown and s.updated_at > p_since
      order by s.updated_at desc limit 200) s), '[]'::jsonb),
    'lines', coalesce((select jsonb_agg(l) from (
      select l.id, l.sheet_id, l.position, l.sku_id, l.barcode, l.sku_name, l.rack_id,
        l.rack_code, l.qty_units, l.pack_mode, l.pack_qty, l.box_count, l.status,
        l.picked_qty, l.confirmed_at, l.confirmed_by, l.movement_id,
        l.replaced_by_line_id, l.backlog_item_id, l.parcel_id, l.parcel_expected,
        l.parcel_sealed, l.updated_at
      from public.sheet_lines l join public.sheets s on s.id = l.sheet_id
      where s.godown_id = v_godown and l.updated_at > p_since
      order by l.updated_at desc limit 500) l), '[]'::jsonb),
    'issues', coalesce((select jsonb_agg(i) from (
      select id, sheet_id, line_id, raised_by, kind, note, voice_path, counted_qty,
        status, resolution, resolved_by, resolved_at, resolution_note, created_at, updated_at
      from public.sheet_issues where godown_id = v_godown and updated_at > p_since
      order by updated_at desc limit 200) i), '[]'::jsonb),
    'requests', coalesce((select jsonb_agg(r) from (
      select id, requested_by, barcode, name, sku_code, pack_qty, note, status,
        reviewed_by, reviewed_at, reject_reason, created_sku_id, created_at, updated_at
      from public.catalog_requests where godown_id = v_godown and updated_at > p_since
      order by updated_at desc limit 100) r), '[]'::jsonb),
    'rack_requests', coalesce((select jsonb_agg(r) from (
      select id, sheet_id, sku_id, proposed_rack_id, scope, reason, status,
        requested_by, created_at, updated_at
      from public.rack_requests where godown_id = v_godown and updated_at > p_since
      order by updated_at desc limit 100) r), '[]'::jsonb),
    'backlog', coalesce((select jsonb_agg(b) from (
      select id, sku_id, barcode, sku_name, qty_units, source_sheet_id, source_line_id,
        issue_id, status, received_by, received_at, written_off_by, written_off_at,
        write_off_reason, note, created_at, updated_at, remaining,
        source_sheet_number, received_by_name
      from public.v_backlog where godown_id = v_godown and updated_at > p_since
      order by updated_at desc limit 200) b), '[]'::jsonb),
    'notifications', coalesce((select jsonb_agg(n) from (
      select id, kind, params, sheet_id, line_id, issue_id, request_id, read_at, created_at
      from public.notifications where user_id = v_me and created_at > p_since
      order by created_at desc limit 100) n), '[]'::jsonb),
    'stock', coalesce((select jsonb_agg(t) from (
      select rack_id, sku_id, qty_on_hand, qty_reserved, updated_at
      from public.rack_stock where godown_id = v_godown and updated_at > p_since
      order by updated_at desc limit 500) t), '[]'::jsonb),
    'pickers', coalesce((select jsonb_agg(p) from (
      select user_id, full_name, active_sheet_id, active_sheet_number
      from public.v_picker_status where godown_id = v_godown) p), '[]'::jsonb),
    'server_time', now()
  );
end;
$$;

grant execute on function public.add_sheet_line(uuid, uuid, uuid, integer, boolean, integer, integer) to authenticated;
grant execute on function public.add_parcel_line(uuid, uuid, uuid, integer, boolean, integer, integer, text, integer) to authenticated;
grant execute on function public.seal_parcel(uuid, text) to authenticated;
grant execute on function public.poll_changes(timestamptz) to authenticated;

notify pgrst, 'reload schema';
