-- InWhen migration 013 — backlog (p4).
-- Run AFTER 013a succeeded. Uses the backlog enum values from 013a.

-- ---- B.1 movements carry desk moves ----
alter table public.movements alter column rack_id drop not null;
alter table public.movements alter column rack_code drop not null;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'movements_backlog_rack_check') then
    alter table public.movements
      add constraint movements_backlog_rack_check
      check ((type in ('backlog_in','backlog_out')) = (rack_id is null));
  end if;
end $$;

comment on constraint movements_backlog_rack_check on public.movements is 'Desk moves have no rack: rack_id is null and rack_code is DESK. qty_before/qty_after are the backlog item remaining before/after.';

-- ---- B.2 backlog_items ----
create table if not exists public.backlog_items (
  id uuid primary key default gen_random_uuid(),
  godown_id uuid not null references public.godowns (id),
  sku_id uuid not null references public.skus (id),
  barcode text not null,
  sku_name text not null,
  qty_units integer not null check (qty_units > 0),
  source_sheet_id uuid not null references public.sheets (id) on delete restrict,
  source_line_id uuid not null references public.sheet_lines (id) on delete restrict,
  issue_id uuid references public.sheet_issues (id) on delete restrict,
  status public.backlog_status not null default 'awaiting_desk',
  received_by uuid references public.profiles (id),
  received_at timestamptz,
  written_off_by uuid references public.profiles (id),
  written_off_at timestamptz,
  write_off_reason text,
  note text not null default '',
  created_at timestamptz not null default now()
);

comment on table public.backlog_items is 'Units a picker brings to the desk instead of shelving. qty_units never changes; desk remaining is qty_units minus non-cancelled backlog lines minus Write-off backlog_out quantities.';
comment on column public.backlog_items.qty_units is 'Desk units for this item. Immutable; remaining is derived, never stored.';
comment on column public.backlog_items.source_sheet_id is 'IN sheet whose backlogged line created this item.';
comment on column public.backlog_items.source_line_id is 'Backlogged source line. Write-off movements point back here.';
comment on column public.backlog_items.status is 'awaiting_desk before receipt, held at the desk, reissued when fully placed on new sheets, written_off when fully written off.';

create index if not exists backlog_items_godown_status_created_idx
  on public.backlog_items (godown_id, status, created_at desc);
create index if not exists backlog_items_source_line_idx
  on public.backlog_items (source_line_id);

drop trigger if exists backlog_items_no_delete on public.backlog_items;
create trigger backlog_items_no_delete
before delete on public.backlog_items
for each row execute function public.forbid_sheet_delete();

alter table public.backlog_items enable row level security;

drop policy if exists backlog_items_select on public.backlog_items;
create policy backlog_items_select on public.backlog_items
  for select using (
    godown_id = public.current_godown_id()
    and (
      public.can_see_all_sheets()
      or exists (
        select 1 from public.sheets s
        where s.id = backlog_items.source_sheet_id
          and s.assigned_to = auth.uid()
      )
    )
  );

grant select on public.backlog_items to authenticated;

-- ---- B.3 sheet_lines.backlog_item_id ----
alter table public.sheet_lines
  add column if not exists backlog_item_id uuid;

comment on column public.sheet_lines.backlog_item_id is 'Backlog item this pending line was cut from. Null for ordinary lines. Cancelling the line returns its units to desk remaining.';

create index if not exists sheet_lines_backlog_item_idx
  on public.sheet_lines (backlog_item_id)
  where backlog_item_id is not null;

-- ---- B.5 finalize_sheet_if_done ----
create or replace function public.finalize_sheet_if_done(
  p_sheet uuid,
  p_actor uuid
)
returns public.sheets
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sheet public.sheets;
  v_open integer;
  v_done_n integer;
  v_done_u integer;
  v_backlog_n integer;
  v_backlog_u integer;
  v_creator_hold boolean;
begin
  select * into v_sheet from public.sheets where id = p_sheet for update;
  if v_sheet.id is null then
    raise exception using message = 'UNKNOWN_SHEET', detail = '{}', errcode = 'P0001';
  end if;
  if v_sheet.status in ('completed', 'picked', 'cancelled') then
    return v_sheet;
  end if;

  select count(*)::integer into v_open
  from public.sheet_lines
  where sheet_id = p_sheet and status in ('pending', 'escalated');
  if v_open > 0 then
    return v_sheet;
  end if;

  select count(*)::integer, coalesce(sum(picked_qty), 0)::integer
    into v_done_n, v_done_u
  from public.sheet_lines
  where sheet_id = p_sheet and status = 'done';

  select count(*)::integer, coalesce(sum(qty_units), 0)::integer
    into v_backlog_n, v_backlog_u
  from public.sheet_lines
  where sheet_id = p_sheet and status = 'backlogged';

  if v_done_n > 0 or v_backlog_n > 0 then
    if v_sheet.type = 'in' then
      update public.sheets
        set status = 'completed', completed_at = now(), completed_by = p_actor
        where id = p_sheet
        returning * into v_sheet;
      perform public.log_sheet_event(
        p_sheet, null, p_actor, 'completed',
        jsonb_build_object('number', v_sheet.number, 'lines', v_done_n, 'units', v_done_u,
          'backlogged_lines', v_backlog_n, 'backlogged_units', v_backlog_u));
      perform public.notify_user(
        v_sheet.created_by, 'sheet_completed',
        'Sheet complete: ' || v_sheet.number,
        v_sheet.number || ' · ' || v_done_n || ' lines · ' || v_done_u || ' units shelved',
        p_sheet, null, null, null,
        jsonb_build_object('number', v_sheet.number, 'lines', v_done_n, 'units', v_done_u,
          'backlogged_lines', v_backlog_n, 'backlogged_units', v_backlog_u));
    else
      update public.sheets
        set status = 'picked', picked_at = now()
        where id = p_sheet
        returning * into v_sheet;
      perform public.log_sheet_event(
        p_sheet, null, p_actor, 'picked',
        jsonb_build_object('number', v_sheet.number, 'lines', v_done_n, 'units', v_done_u,
          'backlogged_lines', v_backlog_n, 'backlogged_units', v_backlog_u));
      select exists (
        select 1 from public.profiles p
        where p.id = v_sheet.created_by
          and p.active = true
          and (
            p.role_template = 'admin'
            or exists (
              select 1 from public.user_permissions up
              where up.user_id = p.id
                and up.permission = 'confirm_receipt'
                and up.granted = true
            )
          )
      ) into v_creator_hold;
      if not v_creator_hold then
        perform public.notify_user(
          v_sheet.created_by, 'sheet_picked',
          'Ready at the desk: ' || v_sheet.number,
          v_sheet.number || ' is at the desk · ' || v_done_n || ' lines',
          p_sheet, null, null, null,
          jsonb_build_object('number', v_sheet.number, 'lines', v_done_n, 'units', v_done_u,
            'backlogged_lines', v_backlog_n, 'backlogged_units', v_backlog_u));
      end if;
      perform public.notify_perm_holders(
        v_sheet.godown_id, 'confirm_receipt', 'sheet_picked',
        'Ready at the desk: ' || v_sheet.number,
        v_sheet.number || ' is at the desk · ' || v_done_n || ' lines',
        p_sheet, null, null, null,
        jsonb_build_object('number', v_sheet.number, 'lines', v_done_n, 'units', v_done_u,
          'backlogged_lines', v_backlog_n, 'backlogged_units', v_backlog_u));
    end if;
  else
    update public.sheets
      set status = 'cancelled', cancelled_at = now(),
          cancelled_by = p_actor, cancel_reason = 'All lines cancelled'
      where id = p_sheet
      returning * into v_sheet;
    perform public.log_sheet_event(
      p_sheet, null, p_actor, 'cancelled',
      jsonb_build_object('number', v_sheet.number, 'reason', 'All lines cancelled'));
    if v_sheet.assigned_to is not null then
      perform public.notify_user(
        v_sheet.assigned_to, 'sheet_cancelled',
        v_sheet.number || ' cancelled',
        'All lines cancelled',
        p_sheet, null, null, null,
        jsonb_build_object('number', v_sheet.number, 'reason', 'All lines cancelled'));
    end if;
  end if;

  return v_sheet;
end;
$$;

-- ---- B.4/B.9 resolve_issue gains to_backlog; accepted_count handles backlog lines ----
create or replace function public.resolve_issue(
  p_issue uuid,
  p_resolution public.issue_resolution,
  p_new_rack uuid default null,
  p_note text default '',
  p_fill_level smallint default null
)
returns public.sheet_issues
language plpgsql
security definer
set search_path = public
as $$
declare
  me public.profiles;
  v_issue public.sheet_issues;
  v_line public.sheet_lines;
  v_sheet public.sheets;
  v_rack public.racks;
  v_new_rack public.racks;
  v_stock public.rack_stock;
  v_before integer;
  v_after integer;
  v_qty integer;
  v_move public.movements;
  v_picker public.profiles;
  v_new_line public.sheet_lines;
  v_pos integer;
  v_avail integer;
  v_shortfall integer;
  v_note text;
  v_title text;
  v_body text;
  v_final public.sheets;
  v_backlog_qty integer;
  v_backlog public.backlog_items;
  v_bl_item public.backlog_items;
  v_bl_remaining integer;
begin
  me := public.current_profile();
  if me is null or not me.active then
    raise exception using message = 'NOT_SIGNED_IN', detail = '{}', errcode = 'P0001';
  end if;
  if not public.has_perm('resolve_issue') then
    raise exception using message = 'MISSING_PERM',
      detail = jsonb_build_object('perm', 'resolve_issue')::text, errcode = 'P0001';
  end if;

  select * into v_issue from public.sheet_issues where id = p_issue;
  if v_issue.id is null then
    raise exception using message = 'UNKNOWN_ISSUE', detail = '{}', errcode = 'P0001';
  end if;
  select * into v_sheet from public.sheets where id = v_issue.sheet_id for update;
  if v_sheet.godown_id <> me.godown_id then
    raise exception using message = 'UNKNOWN_SHEET', detail = '{}', errcode = 'P0001';
  end if;

  select * into v_issue from public.sheet_issues where id = p_issue for update;
  if v_issue.status <> 'open' then
    raise exception using message = 'ISSUE_ALREADY',
      detail = jsonb_build_object('status', v_issue.status)::text, errcode = 'P0001';
  end if;
  select * into v_line from public.sheet_lines where id = v_issue.line_id for update;
  if v_line.status <> 'escalated' then
    raise exception using message = 'LINE_STATUS',
      detail = jsonb_build_object('status', v_line.status)::text, errcode = 'P0001';
  end if;

  select * into v_picker from public.profiles where id = v_sheet.assigned_to;

  if p_resolution = 'accepted_count' then
    if v_issue.counted_qty is null then
      raise exception using message = 'NO_COUNT', detail = '{}', errcode = 'P0001';
    end if;
    v_qty := v_issue.counted_qty;
    if v_sheet.type = 'out' and v_qty > v_line.qty_units then
      raise exception using message = 'TOO_MANY', detail = '{}', errcode = 'P0001';
    end if;
    if p_fill_level is not null and (p_fill_level < 0 or p_fill_level > 4) then
      raise exception using message = 'FILL_REQUIRED', detail = '{}', errcode = 'P0001';
    end if;

    if v_qty = 0 then
      if v_sheet.type = 'out' then
        update public.rack_stock
          set qty_reserved = qty_reserved - v_line.qty_units
          where rack_id = v_line.rack_id and sku_id = v_line.sku_id;
      end if;
      update public.sheet_lines
        set status = 'cancelled', picked_qty = 0
        where id = v_line.id
        returning * into v_line;
    else
      insert into public.rack_stock (godown_id, rack_id, sku_id, qty_on_hand)
      values (me.godown_id, v_line.rack_id, v_line.sku_id, 0)
      on conflict (rack_id, sku_id) do nothing;
      select * into v_stock from public.rack_stock
      where rack_id = v_line.rack_id and sku_id = v_line.sku_id for update;
      v_before := v_stock.qty_on_hand;

      if v_sheet.type = 'in' then
        v_after := v_before + v_qty;
        update public.rack_stock
          set qty_on_hand = v_after
          where rack_id = v_line.rack_id and sku_id = v_line.sku_id;
      else
        if v_before < v_qty or v_stock.qty_reserved < v_line.qty_units then
          raise exception using message = 'STOCK_CHANGED',
            detail = jsonb_build_object('avail', v_before, 'rack', v_line.rack_code)::text,
            errcode = 'P0001';
        end if;
        v_after := v_before - v_qty;
        update public.rack_stock
          set qty_on_hand = qty_on_hand - v_qty,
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
        v_sheet.type::text::public.move_type, v_qty,
        v_before, v_after, v_line.pack_mode, me.id, null,
        v_sheet.id, v_line.id,
        v_sheet.number || ' · line ' || v_line.position
          || ' · accepted count for ' || coalesce(v_picker.full_name, 'picker')
      ) returning * into v_move;

      update public.sheet_lines
        set status = 'done', picked_qty = v_qty,
            confirmed_at = now(), confirmed_by = me.id,
            movement_id = v_move.id
        where id = v_line.id
        returning * into v_line;

      if p_fill_level is not null then
        update public.racks
          set fill_level = p_fill_level, fill_updated_at = now(), fill_updated_by = me.id
          where id = v_line.rack_id;
      end if;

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
            'backlog_out', v_qty,
            v_bl_remaining + v_qty, v_bl_remaining,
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
              v_sheet.number || ' · ' || v_qty || ' ' || v_bl_item.sku_name || ' · ' || v_line.rack_code,
              v_sheet.id, v_line.id, null, null,
              jsonb_build_object('item', v_bl_item.sku_name, 'qty', v_qty,
                'rack', v_line.rack_code, 'number', v_sheet.number));
          end if;
        end if;
      end if;
    end if;

    v_shortfall := v_line.qty_units - v_qty;
    v_note := nullif(trim(coalesce(p_note, '')), '');
    if v_shortfall > 0 then
      v_note := coalesce(v_note || ' · ', '') || 'shortfall ' || v_shortfall;
    end if;

  elsif p_resolution = 'rack_changed' then
    if p_new_rack is null then
      raise exception using message = 'NEED_RACK', detail = '{}', errcode = 'P0001';
    end if;
    select * into v_new_rack from public.racks
    where id = p_new_rack and godown_id = me.godown_id;
    if v_new_rack.id is null or v_new_rack.archived_at is not null then
      raise exception using message = 'UNKNOWN_RACK', detail = '{}', errcode = 'P0001';
    end if;
    if v_new_rack.id = v_line.rack_id then
      raise exception using message = 'SAME_RACK', detail = '{}', errcode = 'P0001';
    end if;

    if v_sheet.type = 'in'
       and not exists (
         select 1 from public.sku_racks sr
         where sr.sku_id = v_line.sku_id and sr.rack_id = v_new_rack.id
       )
       and not exists (
         select 1 from public.sku_rack_overrides so
         where so.sheet_id = v_sheet.id
           and so.sku_id = v_line.sku_id
           and so.rack_id = v_new_rack.id
       )
    then
      raise exception using message = 'RACK_NOT_LINKED',
        detail = jsonb_build_object('rack', v_new_rack.code, 'item', v_line.sku_name)::text,
        errcode = 'P0001';
    end if;

    if v_sheet.type = 'out' then
      update public.rack_stock
        set qty_reserved = qty_reserved - v_line.qty_units
        where rack_id = v_line.rack_id and sku_id = v_line.sku_id;
    end if;
    update public.sheet_lines
      set status = 'cancelled'
      where id = v_line.id
      returning * into v_line;

    select coalesce(max(position), 0) + 1 into v_pos
    from public.sheet_lines where sheet_id = v_sheet.id;
    insert into public.sheet_lines (
      godown_id, sheet_id, position, sku_id, rack_id,
      barcode, sku_name, rack_code,
      qty_units, pack_mode, pack_qty, box_count, status
    ) values (
      me.godown_id, v_sheet.id, v_pos, v_line.sku_id, v_new_rack.id,
      v_line.barcode, v_line.sku_name, v_new_rack.code,
      v_line.qty_units, v_line.pack_mode, v_line.pack_qty, v_line.box_count,
      'pending'
    ) returning * into v_new_line;

    if v_sheet.type = 'out' then
      insert into public.rack_stock (godown_id, rack_id, sku_id, qty_on_hand)
      values (me.godown_id, v_new_rack.id, v_line.sku_id, 0)
      on conflict (rack_id, sku_id) do nothing;
      select * into v_stock from public.rack_stock
      where rack_id = v_new_rack.id and sku_id = v_line.sku_id for update;
      v_avail := v_stock.qty_on_hand - v_stock.qty_reserved;
      if v_avail < v_line.qty_units then
        raise exception using message = 'ONLY_AVAILABLE',
          detail = jsonb_build_object('avail', v_avail, 'rack', v_new_rack.code)::text,
          errcode = 'P0001';
      end if;
      update public.rack_stock
        set qty_reserved = qty_reserved + v_line.qty_units
        where rack_id = v_new_rack.id and sku_id = v_line.sku_id;
    end if;

    update public.sheet_lines
      set replaced_by_line_id = v_new_line.id
      where id = v_line.id;

    perform public.log_sheet_event(
      v_sheet.id, v_line.id, me.id, 'line_cancelled',
      jsonb_build_object(
        'reason', 'rack_changed', 'rack_code', v_line.rack_code,
        'new_rack_code', v_new_rack.code));
    perform public.log_sheet_event(
      v_sheet.id, v_new_line.id, me.id, 'line_added',
      jsonb_build_object(
        'replaces', v_line.id, 'sku_id', v_line.sku_id,
        'rack_code', v_new_rack.code, 'qty_units', v_line.qty_units,
        'merged', false));

    update public.sheets s
      set line_count = t.c, unit_count = t.u
      from (
        select count(*)::integer as c, coalesce(sum(qty_units), 0)::integer as u
        from public.sheet_lines
        where sheet_id = v_sheet.id and status = 'pending'
      ) t
      where s.id = v_sheet.id;

    v_note := nullif(trim(coalesce(p_note, '')), '');

  elsif p_resolution = 'sent_back' then
    update public.sheet_lines
      set status = 'pending'
      where id = v_line.id
      returning * into v_line;
    v_note := nullif(trim(coalesce(p_note, '')), '');

  elsif p_resolution = 'dismissed' then
    if v_sheet.type = 'out' then
      update public.rack_stock
        set qty_reserved = qty_reserved - v_line.qty_units
        where rack_id = v_line.rack_id and sku_id = v_line.sku_id;
    end if;
    update public.sheet_lines
      set status = 'cancelled'
      where id = v_line.id
      returning * into v_line;

    update public.sheets s
      set line_count = t.c, unit_count = t.u
      from (
        select count(*)::integer as c, coalesce(sum(qty_units), 0)::integer as u
        from public.sheet_lines
        where sheet_id = v_sheet.id and status = 'pending'
      ) t
      where s.id = v_sheet.id;

    v_note := nullif(trim(coalesce(p_note, '')), '');

  elsif p_resolution = 'to_backlog' then
    if v_sheet.type <> 'in' then
      raise exception using message = 'BACKLOG_IN_ONLY', detail = '{}', errcode = 'P0001';
    end if;
    v_backlog_qty := coalesce(v_issue.counted_qty, v_line.qty_units);
    if v_backlog_qty is null or v_backlog_qty < 1 then
      raise exception using message = 'QTY_MIN', detail = '{}', errcode = 'P0001';
    end if;

    update public.sheet_lines
      set status = 'backlogged'
      where id = v_line.id
      returning * into v_line;

    insert into public.backlog_items (
      godown_id, sku_id, barcode, sku_name, qty_units,
      source_sheet_id, source_line_id, issue_id, status
    ) values (
      me.godown_id, v_line.sku_id, v_line.barcode, v_line.sku_name, v_backlog_qty,
      v_sheet.id, v_line.id, v_issue.id, 'awaiting_desk'
    ) returning * into v_backlog;

    update public.sheets s
      set line_count = t.c, unit_count = t.u
      from (
        select count(*)::integer as c, coalesce(sum(qty_units), 0)::integer as u
        from public.sheet_lines
        where sheet_id = v_sheet.id and status = 'pending'
      ) t
      where s.id = v_sheet.id;

    perform public.log_sheet_event(
      v_sheet.id, v_line.id, me.id, 'line_backlogged',
      jsonb_build_object('item', v_line.sku_name, 'qty', v_backlog_qty,
        'backlog_item', v_backlog.id, 'number', v_sheet.number));

    if v_sheet.assigned_to is not null then
      perform public.notify_user(
        v_sheet.assigned_to, 'line_backlogged',
        'Bring to desk: ' || v_line.sku_name,
        v_sheet.number || ' · ' || v_backlog_qty || ' ' || v_line.sku_name || ' to the desk',
        v_sheet.id, v_line.id, v_issue.id, null,
        jsonb_build_object('item', v_line.sku_name, 'qty', v_backlog_qty,
          'number', v_sheet.number));
    end if;

    v_note := nullif(trim(coalesce(p_note, '')), '');
  else
    raise exception using message = 'UNKNOWN_RESOLUTION', detail = '{}', errcode = 'P0001';
  end if;

  if v_sheet.status = 'assigned' then
    update public.sheets
      set status = 'in_progress', started_at = coalesce(started_at, now())
      where id = v_sheet.id
      returning * into v_sheet;
  end if;

  update public.sheet_issues
    set status = 'resolved', resolution = p_resolution,
        resolved_by = me.id, resolved_at = now(),
        resolution_note = coalesce(v_note, '')
    where id = p_issue
    returning * into v_issue;

  v_title := v_sheet.number || ': ' || case p_resolution
    when 'accepted_count' then 'Count accepted'
    when 'rack_changed' then 'Rack changed'
    when 'sent_back' then 'Try again'
    when 'to_backlog' then 'To desk'
    else 'Dismissed'
  end;
  if p_resolution = 'rack_changed' then
    v_body := v_line.sku_name || ': ' || v_line.rack_code || ' → ' || v_new_rack.code;
  elsif p_resolution = 'to_backlog' then
    v_body := v_line.sku_name || ' · ' || coalesce(v_issue.counted_qty, v_line.qty_units) || ' to the desk';
    if coalesce(v_note, '') <> '' then
      v_body := v_body || ' · ' || v_note;
    end if;
  else
    v_body := v_line.sku_name || ' at ' || v_line.rack_code;
    if coalesce(v_note, '') <> '' then
      v_body := v_body || ' · ' || v_note;
    end if;
  end if;

  perform public.log_sheet_event(
    v_sheet.id, v_line.id, me.id, 'issue_resolved',
    jsonb_build_object('resolution', p_resolution, 'issue_id', v_issue.id));

  if v_sheet.assigned_to is not null and p_resolution <> 'to_backlog' then
    perform public.notify_user(
      v_sheet.assigned_to, 'issue_resolved', v_title, v_body,
      v_sheet.id, v_line.id, v_issue.id, null,
      jsonb_build_object('number', v_sheet.number, 'resolution', p_resolution,
        'item', v_line.sku_name, 'rack', v_line.rack_code,
        'newRack', case when p_resolution = 'rack_changed' then v_new_rack.code else null end,
        'note', coalesce(v_note, '')));
  end if;

  update public.profiles set last_seen_at = now() where id = me.id;

  v_final := public.finalize_sheet_if_done(v_sheet.id, me.id);

  select * into v_issue from public.sheet_issues where id = p_issue;
  return v_issue;
end;
$$;

-- ---- B.9 confirm_line writes the desk outflow for lines cut from backlog ----
create or replace function public.confirm_line(
  p_line uuid,
  p_rack_token uuid,
  p_counted_qty integer,
  p_fill_level smallint,
  p_item_barcode text default null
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

  select * into v_rack from public.racks where id = v_line.rack_id;
  if p_rack_token is distinct from v_rack.qr_token then
    raise exception using message = 'WRONG_RACK',
      detail = jsonb_build_object('rack', v_line.rack_code)::text, errcode = 'P0001';
  end if;

  if p_item_barcode is not null and p_item_barcode <> v_line.barcode then
    raise exception using message = 'WRONG_ITEM',
      detail = jsonb_build_object('item', v_line.sku_name)::text, errcode = 'P0001';
  end if;

  if p_counted_qty is distinct from v_line.qty_units then
    raise exception using message = 'COUNT_MISMATCH',
      detail = jsonb_build_object('sheet', v_line.qty_units, 'counted', p_counted_qty)::text,
      errcode = 'P0001';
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
      'movement_id', v_move.id, 'fill_level', p_fill_level));

  update public.profiles set last_seen_at = now() where id = me.id;

  v_final := public.finalize_sheet_if_done(v_sheet.id, me.id);

  select * into v_line from public.sheet_lines where id = p_line;
  return v_line;
end;
$$;

-- ---- B.8 backlog lines cancel; desk remaining recomputes ----
comment on function public.remove_sheet_line(uuid) is 'Cancels a pending line. A line cut from backlog cancels and returns its units to desk remaining; remaining recomputes from non-cancelled backlog lines.';
comment on function public.cancel_sheet(uuid, text) is 'Cancels pending/escalated lines. Lines cut from backlog cancel and return their units to desk remaining; remaining recomputes from non-cancelled backlog lines.';

-- ---- B.6 receive_backlog ----
create or replace function public.receive_backlog(p_item uuid)
returns public.backlog_items
language plpgsql
security definer
set search_path = public
as $$
declare
  me public.profiles;
  v_item public.backlog_items;
  v_sheet public.sheets;
  v_line public.sheet_lines;
begin
  me := public.current_profile();
  if me is null or not me.active then
    raise exception using message = 'NOT_SIGNED_IN', detail = '{}', errcode = 'P0001';
  end if;
  if not public.has_perm('create_sheet') and not public.has_perm('resolve_issue') then
    raise exception using message = 'MISSING_PERM',
      detail = jsonb_build_object('perm', 'resolve_issue')::text, errcode = 'P0001';
  end if;

  select * into v_item from public.backlog_items where id = p_item for update;
  if v_item.id is null or v_item.godown_id <> me.godown_id then
    raise exception using message = 'UNKNOWN_ITEM', detail = '{}', errcode = 'P0001';
  end if;
  if v_item.status <> 'awaiting_desk' then
    raise exception using message = 'BACKLOG_STATUS',
      detail = jsonb_build_object('status', v_item.status)::text, errcode = 'P0001';
  end if;

  select * into v_sheet from public.sheets where id = v_item.source_sheet_id;
  if v_sheet.id is null then
    raise exception using message = 'UNKNOWN_SHEET', detail = '{}', errcode = 'P0001';
  end if;
  select * into v_line from public.sheet_lines where id = v_item.source_line_id;
  if v_line.id is null then
    raise exception using message = 'UNKNOWN_LINE', detail = '{}', errcode = 'P0001';
  end if;

  update public.backlog_items
    set status = 'held', received_by = me.id, received_at = now()
    where id = v_item.id
    returning * into v_item;

  insert into public.movements (
    godown_id, rack_id, sku_id, barcode, sku_name, rack_code, actor_name,
    type, qty, qty_before, qty_after, pack_mode, actor_id, session_id,
    sheet_id, sheet_line_id, note
  ) values (
    me.godown_id, null, v_item.sku_id,
    v_item.barcode, v_item.sku_name, 'DESK', me.full_name,
    'backlog_in', v_item.qty_units, 0, v_item.qty_units,
    false, me.id, null,
    v_item.source_sheet_id, v_item.source_line_id,
    v_sheet.number || ' · line ' || v_line.position || ' · to desk'
  );

  perform public.log_sheet_event(
    v_item.source_sheet_id, v_item.source_line_id, me.id, 'backlog_received',
    jsonb_build_object('item', v_item.sku_name, 'qty', v_item.qty_units,
      'backlog_item', v_item.id, 'number', v_sheet.number));

  if v_sheet.created_by <> me.id then
    perform public.notify_user(
      v_sheet.created_by, 'backlog_received',
      'At the desk: ' || v_item.sku_name,
      v_sheet.number || ' · ' || v_item.qty_units || ' ' || v_item.sku_name,
      v_sheet.id, v_line.id, null, null,
      jsonb_build_object('item', v_item.sku_name, 'qty', v_item.qty_units,
        'number', v_sheet.number));
  end if;

  return v_item;
end;
$$;

-- ---- B.7 add_backlog_line ----
create or replace function public.add_backlog_line(
  p_sheet uuid,
  p_item uuid,
  p_rack uuid,
  p_qty_units integer
)
returns public.sheet_lines
language plpgsql
security definer
set search_path = public
as $$
declare
  me public.profiles;
  v_sheet public.sheets;
  v_item public.backlog_items;
  v_sku public.skus;
  v_rack public.racks;
  v_creator public.profiles;
  v_line public.sheet_lines;
  v_pos integer;
  v_remaining integer;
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
  if v_sheet.type <> 'in' then
    raise exception using message = 'BACKLOG_IN_ONLY', detail = '{}', errcode = 'P0001';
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

  select * into v_item from public.backlog_items where id = p_item for update;
  if v_item.id is null or v_item.godown_id <> me.godown_id then
    raise exception using message = 'UNKNOWN_ITEM', detail = '{}', errcode = 'P0001';
  end if;
  if v_item.status <> 'held' then
    raise exception using message = 'BACKLOG_STATUS',
      detail = jsonb_build_object('status', v_item.status)::text, errcode = 'P0001';
  end if;

  select * into v_sku from public.skus
  where id = v_item.sku_id and godown_id = me.godown_id;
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
      where sr.sku_id = v_item.sku_id and sr.rack_id = v_rack.id
    ),
    exists (
      select 1 from public.sku_rack_overrides so
      where so.sheet_id = v_sheet.id
        and so.sku_id = v_item.sku_id
        and so.rack_id = v_rack.id
    )
  into v_linked, v_override;
  if not v_linked and not v_override then
    raise exception using message = 'RACK_NOT_LINKED',
      detail = jsonb_build_object('rack', v_rack.code, 'item', v_item.sku_name)::text,
      errcode = 'P0001';
  end if;

  if p_qty_units is null or p_qty_units < 1 then
    raise exception using message = 'QTY_MIN', detail = '{}', errcode = 'P0001';
  end if;

  select v_item.qty_units
    - coalesce((
        select sum(l2.qty_units) from public.sheet_lines l2
        where l2.backlog_item_id = v_item.id and l2.status <> 'cancelled'
      ), 0)
    - coalesce((
        select sum(m2.qty) from public.movements m2
        where m2.type = 'backlog_out'
          and m2.sheet_line_id = v_item.source_line_id
          and m2.sku_id = v_item.sku_id
          and m2.note like 'Write-off:%'
      ), 0)
    into v_remaining;
  if p_qty_units > v_remaining then
    raise exception using message = 'BACKLOG_QTY',
      detail = jsonb_build_object('remaining', v_remaining)::text, errcode = 'P0001';
  end if;

  select coalesce(max(position), 0) + 1 into v_pos
  from public.sheet_lines where sheet_id = p_sheet;

  insert into public.sheet_lines (
    godown_id, sheet_id, position, sku_id, rack_id,
    barcode, sku_name, rack_code,
    qty_units, pack_mode, pack_qty, box_count, status, backlog_item_id
  ) values (
    me.godown_id, p_sheet, v_pos, v_item.sku_id, v_rack.id,
    v_item.barcode, v_item.sku_name, v_rack.code,
    p_qty_units, false, v_sku.pack_qty, null, 'pending', v_item.id
  ) returning * into v_line;

  update public.sheets s
    set line_count = t.c, unit_count = t.u
    from (
      select count(*)::integer as c, coalesce(sum(qty_units), 0)::integer as u
      from public.sheet_lines
      where sheet_id = p_sheet and status = 'pending'
    ) t
    where s.id = p_sheet;

  perform public.log_sheet_event(
    p_sheet, v_line.id, me.id, 'line_from_backlog',
    jsonb_build_object('backlog_item', v_item.id, 'item', v_item.sku_name,
      'qty_units', p_qty_units, 'rack_code', v_rack.code));

  return v_line;
end;
$$;

-- ---- B.10 write_off_backlog ----
create or replace function public.write_off_backlog(
  p_item uuid,
  p_qty integer,
  p_reason text
)
returns public.backlog_items
language plpgsql
security definer
set search_path = public
as $$
declare
  me public.profiles;
  v_item public.backlog_items;
  v_sheet public.sheets;
  v_line public.sheet_lines;
  v_reason text;
  v_remaining integer;
  v_after integer;
begin
  me := public.current_profile();
  if me is null or not me.active then
    raise exception using message = 'NOT_SIGNED_IN', detail = '{}', errcode = 'P0001';
  end if;
  if not public.has_perm('undo_any') then
    raise exception using message = 'MISSING_PERM',
      detail = jsonb_build_object('perm', 'undo_any')::text, errcode = 'P0001';
  end if;

  v_reason := nullif(trim(coalesce(p_reason, '')), '');
  if v_reason is null or char_length(v_reason) < 3 then
    raise exception using message = 'REASON_REQUIRED', detail = '{}', errcode = 'P0001';
  end if;
  if p_qty is null or p_qty < 1 then
    raise exception using message = 'QTY_MIN', detail = '{}', errcode = 'P0001';
  end if;

  select * into v_item from public.backlog_items where id = p_item for update;
  if v_item.id is null or v_item.godown_id <> me.godown_id then
    raise exception using message = 'UNKNOWN_ITEM', detail = '{}', errcode = 'P0001';
  end if;
  if v_item.status not in ('awaiting_desk', 'held') then
    raise exception using message = 'BACKLOG_STATUS',
      detail = jsonb_build_object('status', v_item.status)::text, errcode = 'P0001';
  end if;

  select * into v_sheet from public.sheets where id = v_item.source_sheet_id;
  if v_sheet.id is null then
    raise exception using message = 'UNKNOWN_SHEET', detail = '{}', errcode = 'P0001';
  end if;
  select * into v_line from public.sheet_lines where id = v_item.source_line_id;
  if v_line.id is null then
    raise exception using message = 'UNKNOWN_LINE', detail = '{}', errcode = 'P0001';
  end if;

  select v_item.qty_units
    - coalesce((
        select sum(l2.qty_units) from public.sheet_lines l2
        where l2.backlog_item_id = v_item.id and l2.status <> 'cancelled'
      ), 0)
    - coalesce((
        select sum(m2.qty) from public.movements m2
        where m2.type = 'backlog_out'
          and m2.sheet_line_id = v_item.source_line_id
          and m2.sku_id = v_item.sku_id
          and m2.note like 'Write-off:%'
      ), 0)
    into v_remaining;
  if p_qty > v_remaining then
    raise exception using message = 'BACKLOG_QTY',
      detail = jsonb_build_object('remaining', v_remaining)::text, errcode = 'P0001';
  end if;
  v_after := v_remaining - p_qty;

  insert into public.movements (
    godown_id, rack_id, sku_id, barcode, sku_name, rack_code, actor_name,
    type, qty, qty_before, qty_after, pack_mode, actor_id, session_id,
    sheet_id, sheet_line_id, note
  ) values (
    me.godown_id, null, v_item.sku_id,
    v_item.barcode, v_item.sku_name, 'DESK', me.full_name,
    'backlog_out', p_qty, v_remaining, v_after,
    false, me.id, null,
    v_item.source_sheet_id, v_item.source_line_id,
    'Write-off: ' || v_reason
  );

  update public.backlog_items
    set write_off_reason = v_reason,
        status = case when v_after <= 0 then 'written_off'::public.backlog_status else status end,
        written_off_by = case when v_after <= 0 then me.id else written_off_by end,
        written_off_at = case when v_after <= 0 then now() else written_off_at end
    where id = v_item.id
    returning * into v_item;

  return v_item;
end;
$$;

-- ---- B.7/B.12 v_backlog ----
create or replace view public.v_backlog
with (security_invoker = true) as
select
  b.*,
  b.qty_units
    - coalesce((
        select sum(l.qty_units) from public.sheet_lines l
        where l.backlog_item_id = b.id and l.status <> 'cancelled'
      ), 0)
    - coalesce((
        select sum(m.qty) from public.movements m
        where m.type = 'backlog_out'
          and m.sheet_line_id = b.source_line_id
          and m.sku_id = b.sku_id
          and m.note like 'Write-off:%'
      ), 0) as remaining,
  s.number as source_sheet_number,
  p.full_name as received_by_name
from public.backlog_items b
join public.sheets s on s.id = b.source_sheet_id
left join public.profiles p on p.id = b.received_by;

comment on view public.v_backlog is 'Desk queue. remaining is item qty_units minus non-cancelled backlog lines minus Write-off backlog_out quantities, plus the source sheet number and receiver name.';

-- ---- B.12 grants ----
grant select on public.backlog_items to authenticated;
grant select on public.v_backlog to authenticated;

grant execute on function public.receive_backlog(uuid) to authenticated;
grant execute on function public.add_backlog_line(uuid, uuid, uuid, integer) to authenticated;
grant execute on function public.write_off_backlog(uuid, integer, text) to authenticated;

notify pgrst, 'reload schema';
