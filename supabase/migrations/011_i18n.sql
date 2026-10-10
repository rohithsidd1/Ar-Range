-- InWhen migration 011 — coded server errors, per-user language, notification params.
-- Run AFTER 010 succeeded. Idempotent: add-column-if-not-exists,
-- drop-if-exists of obsolete overloads, and create-or-replace. Every raise
-- below uses a stable UPPER_SNAKE code
-- in message with JSON params in detail, so clients render their own copy
-- (see docs/ERRORS.md). English title/body stay on notification rows for
-- the dashboard; readers render from params instead.

-- ---- 1. columns ----

alter table public.profiles
  add column if not exists lang text not null default 'en'
  check (lang in ('en', 'te', 'hi'));

alter table public.notifications
  add column if not exists params jsonb not null default '{}';

-- Previously deployed helper signatures must not shadow the new defaulted
-- params argument (nor remain callable without storing the parameters).
drop function if exists public.notify_perm_holders(uuid, public.permission_key, public.notification_kind, text, text, uuid, uuid, uuid, uuid);
drop function if exists public.notify_user(uuid, public.notification_kind, text, text, uuid, uuid, uuid, uuid);

-- ---- 2. self-profile guard: only lang and last_seen_at are self-service ----

create or replace function public.limit_self_profile_update()
returns trigger
language plpgsql
as $$
begin
  if auth.uid() = old.id
     and (new.role_template is distinct from old.role_template
       or new.active is distinct from old.active)
  then
    raise exception using message = 'CANNOT_CHANGE_OWN_ROLE', detail = '{}', errcode = 'P0001';
  end if;
  if auth.uid() = old.id
      and (new.id is distinct from old.id
        or new.created_at is distinct from old.created_at
        or new.org_id is distinct from old.org_id
        or new.godown_id is distinct from old.godown_id
        or new.full_name is distinct from old.full_name
        or new.email is distinct from old.email
        or new.role_template is distinct from old.role_template
        or new.active is distinct from old.active)
  then
    raise exception using message = 'CANNOT_EDIT_PROFILE', detail = '{}', errcode = 'P0001';
  end if;
  return new;
end;
$$;

create or replace function public.set_my_lang(p_lang text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me public.profiles;
begin
  me := public.current_profile();
  if me is null or not me.active then
    raise exception using message = 'NOT_SIGNED_IN', detail = '{}', errcode = 'P0001';
  end if;
  if p_lang is null or p_lang not in ('en', 'te', 'hi') then
    raise exception using message = 'BAD_LANG',
      detail = jsonb_build_object('lang', coalesce(p_lang, ''))::text, errcode = 'P0001';
  end if;
  update public.profiles set lang = p_lang where id = me.id;
end;
$$;

grant execute on function public.set_my_lang(text) to authenticated;
revoke all on function public.set_my_lang(text) from public, anon;

drop trigger if exists profiles_self_limit on public.profiles;
create trigger profiles_self_limit
before update on public.profiles
for each row execute function public.limit_self_profile_update();

create or replace function public.protect_last_admin()
returns trigger
language plpgsql
as $$
declare
  admins integer;
begin
  if old.role_template = 'admin' and (new.active = false or new.role_template is distinct from 'admin') then
    select count(*) into admins
    from public.profiles
    where godown_id = old.godown_id
      and role_template = 'admin'
      and active = true
      and id <> old.id;
    if admins < 1 then
      raise exception using message = 'CANNOT_DISABLE_LAST_ADMIN', detail = '{}', errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;

-- ---- 3. own language ----

create or replace function public.set_my_lang(p_lang text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me public.profiles;
begin
  me := public.current_profile();
  if me is null or not me.active then
    raise exception using message = 'NOT_SIGNED_IN', detail = '{}', errcode = 'P0001';
  end if;
  if p_lang is null or p_lang not in ('en', 'te', 'hi') then
    raise exception using message = 'BAD_LANG',
      detail = jsonb_build_object('lang', coalesce(p_lang, ''))::text, errcode = 'P0001';
  end if;
  update public.profiles set lang = p_lang where id = me.id;
end;
$$;

grant execute on function public.set_my_lang(text) to authenticated;
revoke all on function public.set_my_lang(text) from public, anon;

-- ---- 4. notify helpers carry params ----

create or replace function public.notify_user(
  p_user uuid,
  p_kind public.notification_kind,
  p_title text,
  p_body text,
  p_sheet uuid,
  p_line uuid,
  p_issue uuid,
  p_request uuid,
  p_params jsonb default '{}'
)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  v_godown uuid;
  v_id bigint;
begin
  select godown_id into v_godown
  from public.profiles
  where id = p_user;

  if v_godown is null then
    raise exception using message = 'UNKNOWN_USER', detail = '{}', errcode = 'P0001';
  end if;

  insert into public.notifications (
    godown_id, user_id, kind, title, body,
    sheet_id, line_id, issue_id, request_id, params
  ) values (
    v_godown, p_user, p_kind,
    coalesce(p_title, ''), coalesce(p_body, ''),
    p_sheet, p_line, p_issue, p_request, coalesce(p_params, '{}')
  ) returning id into v_id;

  return v_id;
end;
$$;

create or replace function public.notify_perm_holders(
  p_godown uuid,
  p_perm public.permission_key,
  p_kind public.notification_kind,
  p_title text,
  p_body text,
  p_sheet uuid,
  p_line uuid,
  p_issue uuid,
  p_request uuid,
  p_params jsonb default '{}'
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  r record;
  n integer := 0;
begin
  for r in
    select p.id
    from public.profiles p
    where p.godown_id = p_godown
      and p.active = true
      and (
        p.role_template = 'admin'
        or exists (
          select 1 from public.user_permissions up
          where up.user_id = p.id
            and up.permission = p_perm
            and up.granted = true
        )
      )
  loop
    perform public.notify_user(r.id, p_kind, p_title, p_body, p_sheet, p_line, p_issue, p_request, coalesce(p_params, '{}'));
    n := n + 1;
  end loop;
  return n;
end;
$$;

revoke all on function public.notify_user(uuid, public.notification_kind, text, text, uuid, uuid, uuid, uuid, jsonb) from public, anon, authenticated;
revoke all on function public.notify_perm_holders(uuid, public.permission_key, public.notification_kind, text, text, uuid, uuid, uuid, uuid, jsonb) from public, anon, authenticated;

-- Triggers and internal sheet-event writes also surface errors to the app.
create or replace function public.forbid_barcode_change_after_move()
returns trigger language plpgsql as $$
begin
  if new.barcode is distinct from old.barcode
     and exists (select 1 from public.movements m where m.sku_id = old.id) then
    raise exception using message = 'BARCODE_LOCKED', detail = '{}', errcode = 'P0001';
  end if;
  return new;
end;
$$;

create or replace function public.forbid_movement_mutate()
returns trigger language plpgsql as $$
begin
  raise exception using message = 'MOVEMENTS_APPEND_ONLY', detail = '{}', errcode = 'P0001';
end;
$$;

create or replace function public.forbid_sheet_delete()
returns trigger language plpgsql as $$
begin
  raise exception using message = 'ROWS_NEVER_DELETED',
    detail = jsonb_build_object('table', TG_TABLE_NAME)::text, errcode = 'P0001';
end;
$$;

create or replace function public.lock_done_sheet_line()
returns trigger language plpgsql as $$
begin
  if old.status = 'done'
     and (new.sku_id is distinct from old.sku_id
       or new.rack_id is distinct from old.rack_id
       or new.qty_units is distinct from old.qty_units
       or new.picked_qty is distinct from old.picked_qty
       or new.movement_id is distinct from old.movement_id) then
    raise exception using message = 'CONFIRMED_LINE_IMMUTABLE', detail = '{}', errcode = 'P0001';
  end if;
  return new;
end;
$$;

create or replace function public.lock_notification_row()
returns trigger language plpgsql as $$
begin
  if new.id is distinct from old.id
     or new.godown_id is distinct from old.godown_id
     or new.user_id is distinct from old.user_id
     or new.kind is distinct from old.kind
     or new.title is distinct from old.title
     or new.body is distinct from old.body
     or new.params is distinct from old.params
     or new.sheet_id is distinct from old.sheet_id
     or new.line_id is distinct from old.line_id
     or new.issue_id is distinct from old.issue_id
     or new.request_id is distinct from old.request_id
     or new.created_at is distinct from old.created_at then
    raise exception using message = 'NOTIFICATION_READ_ONLY', detail = '{}', errcode = 'P0001';
  end if;
  return new;
end;
$$;

create or replace function public.log_sheet_event(
  p_sheet uuid, p_line uuid, p_actor uuid,
  p_kind public.sheet_event_kind, p_payload jsonb
)
returns void language plpgsql security definer set search_path = public as $$
declare v_godown uuid;
begin
  select godown_id into v_godown from public.sheets where id = p_sheet;
  if v_godown is null then
    raise exception using message = 'UNKNOWN_SHEET', detail = '{}', errcode = 'P0001';
  end if;
  insert into public.sheet_events (godown_id, sheet_id, line_id, actor_id, kind, payload)
  values (v_godown, p_sheet, p_line, p_actor, p_kind, coalesce(p_payload, '{}'::jsonb));
end;
$$;

-- ---- 0. finalize_sheet_if_done ----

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

  if v_done_n > 0 then
    if v_sheet.type = 'in' then
      update public.sheets
        set status = 'completed', completed_at = now(), completed_by = p_actor
        where id = p_sheet
        returning * into v_sheet;
      perform public.log_sheet_event(
        p_sheet, null, p_actor, 'completed',
        jsonb_build_object('number', v_sheet.number, 'lines', v_done_n, 'units', v_done_u));
      perform public.notify_user(
        v_sheet.created_by, 'sheet_completed',
        'Sheet complete: ' || v_sheet.number,
        v_sheet.number || ' · ' || v_done_n || ' lines · ' || v_done_u || ' units shelved',
        p_sheet, null, null, null,
        jsonb_build_object('number', v_sheet.number, 'lines', v_done_n, 'units', v_done_u));
    else
      update public.sheets
        set status = 'picked', picked_at = now()
        where id = p_sheet
        returning * into v_sheet;
      perform public.log_sheet_event(
        p_sheet, null, p_actor, 'picked',
        jsonb_build_object('number', v_sheet.number, 'lines', v_done_n, 'units', v_done_u));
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
          jsonb_build_object('number', v_sheet.number, 'lines', v_done_n, 'units', v_done_u));
      end if;
      perform public.notify_perm_holders(
        v_sheet.godown_id, 'confirm_receipt', 'sheet_picked',
        'Ready at the desk: ' || v_sheet.number,
        v_sheet.number || ' is at the desk · ' || v_done_n || ' lines',
        p_sheet, null, null, null,
        jsonb_build_object('number', v_sheet.number, 'lines', v_done_n, 'units', v_done_u));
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

create or replace function public.assert_assignable_picker(
  p_picker uuid,
  p_godown uuid
)
returns public.profiles
language plpgsql
security definer
set search_path = public
as $$
declare
  target public.profiles;
  v_num text;
begin
  select * into target from public.profiles where id = p_picker;
  if target.id is null or target.godown_id <> p_godown then
    raise exception using message = 'UNKNOWN_PICKER', detail = '{}', errcode = 'P0001';
  end if;
  if not target.active
     or target.role_template = 'admin'
     or not exists (
       select 1 from public.user_permissions up
       where up.user_id = p_picker
         and up.permission = 'pick_sheet'
         and up.granted = true
     )
  then
    raise exception using message = 'NOT_A_PICKER',
      detail = jsonb_build_object('name', target.full_name)::text, errcode = 'P0001';
  end if;
  if not public.is_picker_free(p_picker) then
    select s.number into v_num
    from public.sheets s
    where s.assigned_to = p_picker
      and s.status in ('assigned', 'in_progress')
    order by s.assigned_at nulls last, s.created_at
    limit 1;
    raise exception using message = 'ALREADY_ON',
      detail = jsonb_build_object('name', target.full_name, 'number', v_num)::text, errcode = 'P0001';
  end if;
  return target;
end;
$$;

-- ---- 1. create_sheet ----

create or replace function public.create_sheet(
  p_type public.sheet_type,
  p_note text default ''
)
returns public.sheets
language plpgsql
security definer
set search_path = public
as $$
declare
  me public.profiles;
  rec public.sheets;
begin
  me := public.current_profile();
  if me is null or not me.active then
    raise exception using message = 'NOT_SIGNED_IN', detail = '{}', errcode = 'P0001';
  end if;
  if not public.has_perm('create_sheet') then
    raise exception using message = 'MISSING_PERM',
      detail = jsonb_build_object('perm', 'create_sheet')::text, errcode = 'P0001';
  end if;

  insert into public.sheets (godown_id, type, number, status, created_by, note)
  values (
    me.godown_id, p_type,
    public.next_sheet_number(me.godown_id, p_type),
    'draft', me.id, coalesce(p_note, '')
  ) returning * into rec;

  perform public.log_sheet_event(
    rec.id, null, me.id, 'created',
    jsonb_build_object('type', p_type, 'number', rec.number));
  return rec;
end;
$$;

-- ---- 2. add_sheet_line ----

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

  select * into v_line from public.sheet_lines
  where sheet_id = p_sheet
    and status = 'pending'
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
      qty_units, pack_mode, pack_qty, box_count, status
    ) values (
      me.godown_id, p_sheet, v_pos, v_sku.id, v_rack.id,
      v_sku.barcode, v_sku.name, v_rack.code,
      p_qty_units, coalesce(p_pack_mode, false), p_pack_qty,
      case when coalesce(p_pack_mode, false) then p_box_count else null end,
      'pending'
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
  return v_line;
end;
$$;

-- ---- 3. remove_sheet_line ----

create or replace function public.remove_sheet_line(p_line uuid)
returns public.sheet_lines
language plpgsql
security definer
set search_path = public
as $$
declare
  me public.profiles;
  v_line public.sheet_lines;
  v_sheet public.sheets;
  v_creator public.profiles;
begin
  me := public.current_profile();
  if me is null or not me.active then
    raise exception using message = 'NOT_SIGNED_IN', detail = '{}', errcode = 'P0001';
  end if;
  if not public.has_perm('create_sheet') then
    raise exception using message = 'MISSING_PERM',
      detail = jsonb_build_object('perm', 'create_sheet')::text, errcode = 'P0001';
  end if;

  select * into v_line from public.sheet_lines where id = p_line;
  if v_line.id is null then
    raise exception using message = 'UNKNOWN_LINE', detail = '{}', errcode = 'P0001';
  end if;
  select * into v_sheet from public.sheets where id = v_line.sheet_id for update;
  if v_sheet.godown_id <> me.godown_id then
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

  select * into v_line from public.sheet_lines where id = p_line for update;
  if v_line.status <> 'pending' then
    raise exception using message = 'LINE_ALREADY_DONE',
      detail = jsonb_build_object('status', v_line.status)::text, errcode = 'P0001';
  end if;

  if v_sheet.type = 'out' then
    update public.rack_stock
      set qty_reserved = qty_reserved - v_line.qty_units
      where rack_id = v_line.rack_id and sku_id = v_line.sku_id;
  end if;

  update public.sheet_lines
    set status = 'cancelled'
    where id = p_line
    returning * into v_line;

  update public.sheets s
    set line_count = t.c, unit_count = t.u
    from (
      select count(*)::integer as c, coalesce(sum(qty_units), 0)::integer as u
      from public.sheet_lines
      where sheet_id = v_sheet.id and status = 'pending'
    ) t
    where s.id = v_sheet.id;

  perform public.log_sheet_event(
    v_sheet.id, p_line, me.id, 'line_removed',
    jsonb_build_object('rack_code', v_line.rack_code, 'qty_units', v_line.qty_units));
  return v_line;
end;
$$;

-- ---- 4. open_sheet ----

create or replace function public.open_sheet(p_sheet uuid)
returns public.sheets
language plpgsql
security definer
set search_path = public
as $$
declare
  me public.profiles;
  v_sheet public.sheets;
  v_creator public.profiles;
  v_pending integer;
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
  if v_sheet.status <> 'draft' then
    raise exception using message = 'SHEET_ALREADY_TERMINAL',
      detail = jsonb_build_object('status', v_sheet.status)::text, errcode = 'P0001';
  end if;

  select count(*)::integer into v_pending
  from public.sheet_lines where sheet_id = p_sheet and status = 'pending';
  if v_pending < 1 then
    raise exception using message = 'NEED_LINE', detail = '{}', errcode = 'P0001';
  end if;

  update public.sheets
    set status = 'open'
    where id = p_sheet
    returning * into v_sheet;

  perform public.log_sheet_event(
    p_sheet, null, me.id, 'opened',
    jsonb_build_object('number', v_sheet.number, 'lines', v_pending));
  return v_sheet;
end;
$$;

-- ---- 5. assign_sheet ----

create or replace function public.assign_sheet(
  p_sheet uuid,
  p_picker uuid
)
returns public.sheets
language plpgsql
security definer
set search_path = public
as $$
declare
  me public.profiles;
  v_sheet public.sheets;
  v_picker public.profiles;
  v_first_rack text;
  v_rack_count integer;
  v_body text;
begin
  me := public.current_profile();
  if me is null or not me.active then
    raise exception using message = 'NOT_SIGNED_IN', detail = '{}', errcode = 'P0001';
  end if;
  if not public.has_perm('assign_sheet') then
    raise exception using message = 'MISSING_PERM',
      detail = jsonb_build_object('perm', 'assign_sheet')::text, errcode = 'P0001';
  end if;

  select * into v_sheet from public.sheets where id = p_sheet for update;
  if v_sheet.id is null or v_sheet.godown_id <> me.godown_id then
    raise exception using message = 'UNKNOWN_SHEET', detail = '{}', errcode = 'P0001';
  end if;
  if v_sheet.status = 'draft' then
    raise exception using message = 'OPEN_SHEET_FIRST', detail = '{}', errcode = 'P0001';
  end if;
  if v_sheet.status <> 'open' then
    if v_sheet.assigned_to is null then
      raise exception using message = 'SHEET_STATUS',
        detail = jsonb_build_object('status', v_sheet.status)::text, errcode = 'P0001';
    end if;
    select full_name into v_body from public.profiles where id = v_sheet.assigned_to;
    raise exception using message = 'ALREADY_ASSIGNED',
      detail = jsonb_build_object('name', v_body)::text, errcode = 'P0001';
  end if;

  v_picker := public.assert_assignable_picker(p_picker, me.godown_id);

  update public.sheets
    set assigned_to = v_picker.id, assigned_by = me.id,
        assigned_at = now(), status = 'assigned'
    where id = p_sheet
    returning * into v_sheet;

  select rack_code into v_first_rack
  from public.sheet_lines
  where sheet_id = p_sheet and status = 'pending'
  order by position limit 1;
  select count(distinct rack_code)::integer into v_rack_count
  from public.sheet_lines
  where sheet_id = p_sheet and status = 'pending';
  v_body := v_sheet.line_count || ' lines · ' || v_sheet.unit_count || ' units · '
    || coalesce(v_first_rack, '')
    || case when v_rack_count > 1 then '…' else '' end;

  perform public.log_sheet_event(
    p_sheet, null, me.id, 'assigned',
    jsonb_build_object(
      'number', v_sheet.number,
      'picker_id', v_picker.id, 'picker_name', v_picker.full_name));
  perform public.notify_user(
    v_picker.id, 'sheet_assigned',
    'New sheet: ' || v_sheet.number, v_body,
    p_sheet, null, null, null,
    jsonb_build_object('number', v_sheet.number, 'lines', v_sheet.line_count,
      'units', v_sheet.unit_count, 'rack', coalesce(v_first_rack, '')));
  return v_sheet;
end;
$$;

-- ---- 6. reassign_sheet ----

create or replace function public.reassign_sheet(
  p_sheet uuid,
  p_picker uuid
)
returns public.sheets
language plpgsql
security definer
set search_path = public
as $$
declare
  me public.profiles;
  v_sheet public.sheets;
  v_old public.profiles;
  v_new public.profiles;
  v_first_rack text;
  v_rack_count integer;
  v_body text;
begin
  me := public.current_profile();
  if me is null or not me.active then
    raise exception using message = 'NOT_SIGNED_IN', detail = '{}', errcode = 'P0001';
  end if;
  if not public.has_perm('assign_sheet') then
    raise exception using message = 'MISSING_PERM',
      detail = jsonb_build_object('perm', 'assign_sheet')::text, errcode = 'P0001';
  end if;

  select * into v_sheet from public.sheets where id = p_sheet for update;
  if v_sheet.id is null or v_sheet.godown_id <> me.godown_id then
    raise exception using message = 'UNKNOWN_SHEET', detail = '{}', errcode = 'P0001';
  end if;
  if v_sheet.status not in ('assigned', 'in_progress') then
    raise exception using message = 'CANNOT_REASSIGN',
      detail = jsonb_build_object('status', v_sheet.status)::text, errcode = 'P0001';
  end if;
  if v_sheet.assigned_to = p_picker then
    select * into v_old from public.profiles where id = v_sheet.assigned_to;
    raise exception using message = 'ALREADY_ASSIGNED',
      detail = jsonb_build_object('name', v_old.full_name)::text, errcode = 'P0001';
  end if;

  v_new := public.assert_assignable_picker(p_picker, me.godown_id);
  select * into v_old from public.profiles where id = v_sheet.assigned_to;

  update public.sheets
    set assigned_to = v_new.id, assigned_by = me.id, assigned_at = now()
    where id = p_sheet
    returning * into v_sheet;

  select rack_code into v_first_rack
  from public.sheet_lines
  where sheet_id = p_sheet and status = 'pending'
  order by position limit 1;
  select count(distinct rack_code)::integer into v_rack_count
  from public.sheet_lines
  where sheet_id = p_sheet and status = 'pending';
  v_body := v_sheet.line_count || ' lines · ' || v_sheet.unit_count || ' units · '
    || coalesce(v_first_rack, '')
    || case when v_rack_count > 1 then '…' else '' end;

  perform public.log_sheet_event(
    p_sheet, null, me.id, 'reassigned',
    jsonb_build_object(
      'number', v_sheet.number,
      'from', v_old.id, 'from_name', v_old.full_name,
      'to', v_new.id, 'to_name', v_new.full_name));
  perform public.notify_user(
    v_old.id, 'sheet_reassigned',
    v_sheet.number || ' reassigned',
    v_sheet.number || ' was moved to ' || v_new.full_name,
    p_sheet, null, null, null,
    jsonb_build_object('number', v_sheet.number, 'picker', v_new.full_name));
  perform public.notify_user(
    v_new.id, 'sheet_assigned',
    'New sheet: ' || v_sheet.number, v_body,
    p_sheet, null, null, null,
    jsonb_build_object('number', v_sheet.number, 'lines', v_sheet.line_count,
      'units', v_sheet.unit_count, 'rack', coalesce(v_first_rack, '')));
  return v_sheet;
end;
$$;

-- ---- 7. unassign_sheet ----

create or replace function public.unassign_sheet(p_sheet uuid)
returns public.sheets
language plpgsql
security definer
set search_path = public
as $$
declare
  me public.profiles;
  v_sheet public.sheets;
  v_old public.profiles;
begin
  me := public.current_profile();
  if me is null or not me.active then
    raise exception using message = 'NOT_SIGNED_IN', detail = '{}', errcode = 'P0001';
  end if;
  if not public.has_perm('assign_sheet') then
    raise exception using message = 'MISSING_PERM',
      detail = jsonb_build_object('perm', 'assign_sheet')::text, errcode = 'P0001';
  end if;

  select * into v_sheet from public.sheets where id = p_sheet for update;
  if v_sheet.id is null or v_sheet.godown_id <> me.godown_id then
    raise exception using message = 'UNKNOWN_SHEET', detail = '{}', errcode = 'P0001';
  end if;
  if v_sheet.status not in ('assigned', 'in_progress') then
    raise exception using message = 'CANNOT_UNASSIGN',
      detail = jsonb_build_object('status', v_sheet.status)::text, errcode = 'P0001';
  end if;

  select * into v_old from public.profiles where id = v_sheet.assigned_to;

  update public.sheets
    set assigned_to = null, assigned_by = null, assigned_at = null,
        status = 'open'
    where id = p_sheet
    returning * into v_sheet;

  perform public.log_sheet_event(
    p_sheet, null, me.id, 'reassigned',
    jsonb_build_object(
      'number', v_sheet.number,
      'from', v_old.id, 'from_name', v_old.full_name,
      'to', null));
  perform public.notify_user(
    v_old.id, 'sheet_reassigned',
    v_sheet.number || ' taken back',
    v_sheet.number || ' was taken back',
    p_sheet, null, null, null,
    jsonb_build_object('number', v_sheet.number));
  return v_sheet;
end;
$$;

-- ---- 8. cancel_sheet ----

create or replace function public.cancel_sheet(
  p_sheet uuid,
  p_reason text
)
returns public.sheets
language plpgsql
security definer
set search_path = public
as $$
declare
  me public.profiles;
  v_sheet public.sheets;
  v_done integer;
  v_cancelled integer;
  r record;
begin
  me := public.current_profile();
  if me is null or not me.active then
    raise exception using message = 'NOT_SIGNED_IN', detail = '{}', errcode = 'P0001';
  end if;
  if not public.has_perm('create_sheet') and not public.has_perm('assign_sheet') then
    raise exception using message = 'MISSING_PERM',
      detail = jsonb_build_object('perm', 'assign_sheet')::text, errcode = 'P0001';
  end if;

  select * into v_sheet from public.sheets where id = p_sheet for update;
  if v_sheet.id is null or v_sheet.godown_id <> me.godown_id then
    raise exception using message = 'UNKNOWN_SHEET', detail = '{}', errcode = 'P0001';
  end if;
  if v_sheet.status in ('completed', 'cancelled') then
    raise exception using message = 'SHEET_ALREADY_TERMINAL',
      detail = jsonb_build_object('status', v_sheet.status)::text, errcode = 'P0001';
  end if;
  if nullif(trim(coalesce(p_reason, '')), '') is null then
    raise exception using message = 'REASON_REQUIRED', detail = '{}', errcode = 'P0001';
  end if;

  select count(*)::integer into v_done
  from public.sheet_lines where sheet_id = p_sheet and status = 'done';
  if v_done > 0 then
    raise exception using message = 'CANNOT_CANCEL_DONE',
      detail = jsonb_build_object('lines', v_done)::text, errcode = 'P0001';
  end if;

  v_cancelled := 0;
  for r in
    select * from public.sheet_lines
    where sheet_id = p_sheet and status in ('pending', 'escalated')
    for update
  loop
    if v_sheet.type = 'out' then
      update public.rack_stock
        set qty_reserved = qty_reserved - r.qty_units
        where rack_id = r.rack_id and sku_id = r.sku_id;
    end if;
    update public.sheet_lines set status = 'cancelled' where id = r.id;
    update public.sheet_issues
      set status = 'resolved', resolution = 'dismissed',
          resolved_by = me.id, resolved_at = now(),
          resolution_note = 'Sheet cancelled'
      where line_id = r.id and status = 'open';
    v_cancelled := v_cancelled + 1;
  end loop;

  update public.sheets s
    set line_count = 0, unit_count = 0
    where s.id = p_sheet;

  update public.sheets
    set status = 'cancelled', cancelled_at = now(),
        cancelled_by = me.id, cancel_reason = trim(p_reason)
    where id = p_sheet
    returning * into v_sheet;

  perform public.log_sheet_event(
    p_sheet, null, me.id, 'cancelled',
    jsonb_build_object(
      'number', v_sheet.number,
      'reason', trim(p_reason), 'lines', v_cancelled));
  if v_sheet.assigned_to is not null then
    perform public.notify_user(
      v_sheet.assigned_to, 'sheet_cancelled',
      v_sheet.number || ' cancelled', trim(p_reason),
      p_sheet, null, null, null,
      jsonb_build_object('number', v_sheet.number, 'reason', trim(p_reason)));
  end if;
  return v_sheet;
end;
$$;

-- ---- 9. confirm_receipt ----

create or replace function public.confirm_receipt(p_sheet uuid)
returns public.sheets
language plpgsql
security definer
set search_path = public
as $$
declare
  me public.profiles;
  v_sheet public.sheets;
begin
  me := public.current_profile();
  if me is null or not me.active then
    raise exception using message = 'NOT_SIGNED_IN', detail = '{}', errcode = 'P0001';
  end if;
  if not public.has_perm('confirm_receipt') then
    raise exception using message = 'MISSING_PERM',
      detail = jsonb_build_object('perm', 'confirm_receipt')::text, errcode = 'P0001';
  end if;

  select * into v_sheet from public.sheets where id = p_sheet for update;
  if v_sheet.id is null or v_sheet.godown_id <> me.godown_id then
    raise exception using message = 'UNKNOWN_SHEET', detail = '{}', errcode = 'P0001';
  end if;
  if v_sheet.type <> 'out' or v_sheet.status <> 'picked' then
    raise exception using message = 'NOTHING_TO_RECEIVE',
      detail = jsonb_build_object('status', v_sheet.status)::text, errcode = 'P0001';
  end if;

  update public.sheets
    set status = 'completed', completed_at = now(), completed_by = me.id
    where id = p_sheet
    returning * into v_sheet;

  perform public.log_sheet_event(
    p_sheet, null, me.id, 'completed',
    jsonb_build_object('number', v_sheet.number, 'received_by', me.full_name));
  return v_sheet;
end;
$$;

-- ---- 10. confirm_line ----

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

-- ---- 11. raise_issue ----

create or replace function public.raise_issue(
  p_line uuid,
  p_kind public.issue_kind,
  p_note text default '',
  p_voice_path text default null,
  p_counted_qty integer default null
)
returns public.sheet_issues
language plpgsql
security definer
set search_path = public
as $$
declare
  me public.profiles;
  v_line public.sheet_lines;
  v_sheet public.sheets;
  v_issue public.sheet_issues;
  v_creator_hold boolean;
  v_body text;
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
  if exists (
    select 1 from public.sheet_issues
    where line_id = p_line and status = 'open'
  ) then
    raise exception using message = 'ALREADY_RAISED', detail = '{}', errcode = 'P0001';
  end if;

  if p_counted_qty is not null and p_counted_qty < 0 then
    raise exception using message = 'COUNT_NEGATIVE', detail = '{}', errcode = 'P0001';
  end if;

  update public.sheet_lines
    set status = 'escalated'
    where id = p_line
    returning * into v_line;

  if v_sheet.status = 'assigned' then
    update public.sheets
      set status = 'in_progress', started_at = coalesce(started_at, now())
      where id = v_sheet.id
      returning * into v_sheet;
  end if;

  insert into public.sheet_issues (
    godown_id, sheet_id, line_id, raised_by, kind,
    note, voice_path, counted_qty, status
  ) values (
    me.godown_id, v_sheet.id, p_line, me.id, p_kind,
    coalesce(p_note, ''), p_voice_path, p_counted_qty, 'open'
  ) returning * into v_issue;

  perform public.log_sheet_event(
    v_sheet.id, p_line, me.id, 'line_escalated',
    jsonb_build_object(
      'kind', p_kind, 'counted_qty', p_counted_qty,
      'has_voice', (p_voice_path is not null)));

  v_body := me.full_name || ' · ' || v_line.sku_name || ' at ' || v_line.rack_code
    || ' · ' || case p_kind
         when 'rack_full' then 'Rack full'
         when 'short_stock' then 'Short stock'
         when 'wrong_item' then 'Wrong item'
         when 'damaged' then 'Damaged'
         else 'Other'
       end
    || case when p_counted_qty is null then '' else ' · counted ' || p_counted_qty end;

  select exists (
    select 1 from public.profiles p
    where p.id = v_sheet.created_by
      and p.active = true
      and (
        p.role_template = 'admin'
        or exists (
          select 1 from public.user_permissions up
          where up.user_id = p.id
            and up.permission = 'resolve_issue'
            and up.granted = true
        )
      )
  ) into v_creator_hold;
  if not v_creator_hold then
    perform public.notify_user(
      v_sheet.created_by, 'line_escalated',
      'Problem on ' || v_sheet.number, v_body,
      v_sheet.id, p_line, v_issue.id, null,
      jsonb_build_object('number', v_sheet.number, 'item', v_line.sku_name,
        'rack', v_line.rack_code, 'kind', p_kind, 'counted', p_counted_qty,
        'requester', me.full_name));
  end if;
  perform public.notify_perm_holders(
    me.godown_id, 'resolve_issue', 'line_escalated',
    'Problem on ' || v_sheet.number, v_body,
    v_sheet.id, p_line, v_issue.id, null,
    jsonb_build_object('number', v_sheet.number, 'item', v_line.sku_name,
      'rack', v_line.rack_code, 'kind', p_kind, 'counted', p_counted_qty,
      'requester', me.full_name));

  update public.profiles set last_seen_at = now() where id = me.id;

  return v_issue;
end;
$$;

-- ---- 12. resolve_issue ----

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
    else 'Dismissed'
  end;
  if p_resolution = 'rack_changed' then
    v_body := v_line.sku_name || ': ' || v_line.rack_code || ' → ' || v_new_rack.code;
  else
    v_body := v_line.sku_name || ' at ' || v_line.rack_code;
    if coalesce(v_note, '') <> '' then
      v_body := v_body || ' · ' || v_note;
    end if;
  end if;

  perform public.log_sheet_event(
    v_sheet.id, v_line.id, me.id, 'issue_resolved',
    jsonb_build_object('resolution', p_resolution, 'issue_id', v_issue.id));

  if v_sheet.assigned_to is not null then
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

-- ---- 13. request_catalog_item ----

create or replace function public.request_catalog_item(
  p_barcode text,
  p_name text,
  p_sku_code text default null,
  p_pack_qty integer default 1,
  p_note text default ''
)
returns public.catalog_requests
language plpgsql
security definer
set search_path = public
as $$
declare
  me public.profiles;
  v_barcode text;
  v_name text;
  v_sku_code text;
  v_sku public.skus;
  v_req public.catalog_requests;
  v_requester text;
begin
  me := public.current_profile();
  if me is null or not me.active then
    raise exception using message = 'NOT_SIGNED_IN', detail = '{}', errcode = 'P0001';
  end if;
  if not public.has_perm('request_catalog') and not public.has_perm('create_sku') then
    raise exception using message = 'MISSING_PERM',
      detail = jsonb_build_object('perm', 'request_catalog')::text, errcode = 'P0001';
  end if;

  v_barcode := nullif(trim(coalesce(p_barcode, '')), '');
  v_name := nullif(trim(coalesce(p_name, '')), '');
  if v_barcode is null then
    raise exception using message = 'BARCODE_REQUIRED', detail = '{}', errcode = 'P0001';
  end if;
  if v_name is null then
    raise exception using message = 'NAME_REQUIRED', detail = '{}', errcode = 'P0001';
  end if;
  v_sku_code := upper(coalesce(nullif(trim(coalesce(p_sku_code, '')), ''), v_barcode));
  if p_pack_qty is null or p_pack_qty < 1 then
    raise exception using message = 'PACK_MIN', detail = '{}', errcode = 'P0001';
  end if;

  select * into v_sku from public.skus
  where godown_id = me.godown_id and barcode = v_barcode;
  if v_sku.id is not null then
    raise exception using message = 'IN_CATALOG',
      detail = jsonb_build_object('name', v_sku.name)::text, errcode = 'P0001';
  end if;

  select cr.* into v_req from public.catalog_requests cr
  join public.profiles p on p.id = cr.requested_by
  where cr.godown_id = me.godown_id
    and cr.barcode = v_barcode
    and cr.status = 'pending'
  limit 1;
  if v_req.id is not null then
    select full_name into v_requester from public.profiles where id = v_req.requested_by;
    raise exception using message = 'ALREADY_REQUESTED',
      detail = jsonb_build_object('name', v_requester)::text, errcode = 'P0001';
  end if;

  insert into public.catalog_requests (
    godown_id, requested_by, barcode, name, sku_code, pack_qty, note, status
  ) values (
    me.godown_id, me.id, v_barcode, v_name, v_sku_code, p_pack_qty,
    coalesce(p_note, ''), 'pending'
  ) returning * into v_req;

  perform public.notify_perm_holders(
    me.godown_id, 'approve_catalog', 'catalog_request',
    'New item request',
    v_barcode || ' · ' || v_name || ' · by ' || me.full_name,
    null, null, null, v_req.id,
    jsonb_build_object('barcode', v_barcode, 'name', v_name, 'requester', me.full_name));
  return v_req;
end;
$$;

-- ---- 14. approve_catalog_request ----

create or replace function public.approve_catalog_request(
  p_request uuid,
  p_name text default null,
  p_sku_code text default null,
  p_pack_qty integer default null
)
returns public.skus
language plpgsql
security definer
set search_path = public
as $$
declare
  me public.profiles;
  v_req public.catalog_requests;
  v_name text;
  v_sku_code text;
  v_pack integer;
  v_clash public.skus;
  v_sku public.skus;
begin
  me := public.current_profile();
  if me is null or not me.active then
    raise exception using message = 'NOT_SIGNED_IN', detail = '{}', errcode = 'P0001';
  end if;
  if not public.has_perm('approve_catalog') then
    raise exception using message = 'MISSING_PERM',
      detail = jsonb_build_object('perm', 'approve_catalog')::text, errcode = 'P0001';
  end if;

  select * into v_req from public.catalog_requests where id = p_request for update;
  if v_req.id is null or v_req.godown_id <> me.godown_id then
    raise exception using message = 'UNKNOWN_REQUEST', detail = '{}', errcode = 'P0001';
  end if;
  if v_req.status <> 'pending' then
    raise exception using message = 'REQUEST_ALREADY_REVIEWED',
      detail = jsonb_build_object('status', v_req.status)::text, errcode = 'P0001';
  end if;

  v_name := coalesce(nullif(trim(coalesce(p_name, '')), ''), v_req.name);
  v_sku_code := upper(coalesce(nullif(trim(coalesce(p_sku_code, '')), ''), v_req.sku_code));
  v_pack := coalesce(p_pack_qty, v_req.pack_qty);
  if v_name is null or v_name = '' then
    raise exception using message = 'NAME_REQUIRED', detail = '{}', errcode = 'P0001';
  end if;
  if v_pack is null or v_pack < 1 then
    raise exception using message = 'PACK_MIN', detail = '{}', errcode = 'P0001';
  end if;

  select * into v_clash from public.skus
  where godown_id = me.godown_id and barcode = v_req.barcode;
  if v_clash.id is not null then
    raise exception using message = 'IN_CATALOG',
      detail = jsonb_build_object('name', v_clash.name)::text, errcode = 'P0001';
  end if;
  select * into v_clash from public.skus
  where godown_id = me.godown_id and sku_code = v_sku_code;
  if v_clash.id is not null then
    raise exception using message = 'SKU_TAKEN', detail = '{}', errcode = 'P0001';
  end if;

  insert into public.skus (
    godown_id, barcode, sku_code, name, pack_qty, created_by
  ) values (
    me.godown_id, v_req.barcode, v_sku_code, v_name, v_pack, me.id
  ) returning * into v_sku;

  update public.catalog_requests
    set status = 'approved', reviewed_by = me.id, reviewed_at = now(),
        created_sku_id = v_sku.id
    where id = p_request;

  perform public.notify_user(
    v_req.requested_by, 'catalog_approved',
    v_name || ' is in the catalog',
    v_req.barcode || ' · pack ' || v_pack || '. You can add it to your sheet now',
    null, null, null, v_req.id,
    jsonb_build_object('name', v_name, 'barcode', v_req.barcode, 'pack', v_pack));
  return v_sku;
end;
$$;

-- ---- 15. reject_catalog_request ----

create or replace function public.reject_catalog_request(
  p_request uuid,
  p_reason text
)
returns public.catalog_requests
language plpgsql
security definer
set search_path = public
as $$
declare
  me public.profiles;
  v_req public.catalog_requests;
begin
  me := public.current_profile();
  if me is null or not me.active then
    raise exception using message = 'NOT_SIGNED_IN', detail = '{}', errcode = 'P0001';
  end if;
  if not public.has_perm('approve_catalog') then
    raise exception using message = 'MISSING_PERM',
      detail = jsonb_build_object('perm', 'approve_catalog')::text, errcode = 'P0001';
  end if;

  select * into v_req from public.catalog_requests where id = p_request for update;
  if v_req.id is null or v_req.godown_id <> me.godown_id then
    raise exception using message = 'UNKNOWN_REQUEST', detail = '{}', errcode = 'P0001';
  end if;
  if v_req.status <> 'pending' then
    raise exception using message = 'REQUEST_ALREADY_REVIEWED',
      detail = jsonb_build_object('status', v_req.status)::text, errcode = 'P0001';
  end if;
  if nullif(trim(coalesce(p_reason, '')), '') is null then
    raise exception using message = 'REASON_REQUIRED', detail = '{}', errcode = 'P0001';
  end if;

  update public.catalog_requests
    set status = 'rejected', reject_reason = trim(p_reason),
        reviewed_by = me.id, reviewed_at = now()
    where id = p_request
    returning * into v_req;

  perform public.notify_user(
    v_req.requested_by, 'catalog_rejected',
    'Request declined: ' || v_req.name, trim(p_reason),
    null, null, null, v_req.id,
    jsonb_build_object('name', v_req.name, 'reason', trim(p_reason)));
  return v_req;
end;
$$;

-- ---- 16. set_rack_fill ----

create or replace function public.set_rack_fill(
  p_rack uuid,
  p_level smallint
)
returns public.racks
language plpgsql
security definer
set search_path = public
as $$
declare
  me public.profiles;
  v_rack public.racks;
begin
  me := public.current_profile();
  if me is null or not me.active then
    raise exception using message = 'NOT_SIGNED_IN', detail = '{}', errcode = 'P0001';
  end if;
  if not public.has_perm('edit_rack') then
    raise exception using message = 'MISSING_PERM',
      detail = jsonb_build_object('perm', 'edit_rack')::text, errcode = 'P0001';
  end if;

  select * into v_rack from public.racks
  where id = p_rack and godown_id = me.godown_id for update;
  if v_rack.id is null or v_rack.archived_at is not null then
    raise exception using message = 'UNKNOWN_RACK', detail = '{}', errcode = 'P0001';
  end if;
  if p_level is null or p_level < 0 or p_level > 4 then
    raise exception using message = 'FILL_RANGE', detail = '{}', errcode = 'P0001';
  end if;

  update public.racks
    set fill_level = p_level, fill_updated_at = now(), fill_updated_by = me.id
    where id = p_rack
    returning * into v_rack;
  return v_rack;
end;
$$;

-- ---- 17. rotate_rack_qr ----

create or replace function public.rotate_rack_qr(p_rack uuid)
returns public.racks
language plpgsql
security definer
set search_path = public
as $$
declare
  me public.profiles;
  v_rack public.racks;
begin
  me := public.current_profile();
  if me is null or not me.active then
    raise exception using message = 'NOT_SIGNED_IN', detail = '{}', errcode = 'P0001';
  end if;
  if not public.has_perm('edit_rack') then
    raise exception using message = 'MISSING_PERM',
      detail = jsonb_build_object('perm', 'edit_rack')::text, errcode = 'P0001';
  end if;

  select * into v_rack from public.racks
  where id = p_rack and godown_id = me.godown_id for update;
  if v_rack.id is null or v_rack.archived_at is not null then
    raise exception using message = 'UNKNOWN_RACK', detail = '{}', errcode = 'P0001';
  end if;

  update public.racks
    set qr_token = gen_random_uuid()
    where id = p_rack
    returning * into v_rack;
  return v_rack;
end;
$$;

-- ---- 18. mark_notifications_read ----

create or replace function public.mark_notifications_read(
  p_ids bigint[] default null
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  me public.profiles;
  v_n integer;
begin
  me := public.current_profile();
  if me is null or not me.active then
    raise exception using message = 'NOT_SIGNED_IN', detail = '{}', errcode = 'P0001';
  end if;

  update public.notifications
    set read_at = now()
    where user_id = me.id
      and read_at is null
      and (p_ids is null or id = any(p_ids));
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;

-- ---- 19. register_device_token (010 ownership rules kept) ----

create or replace function public.register_device_token(
  p_token text,
  p_platform text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me public.profiles;
  v_token text;
  v_owner uuid;
begin
  me := public.current_profile();
  if me is null or not me.active then
    raise exception using message = 'NOT_SIGNED_IN', detail = '{}', errcode = 'P0001';
  end if;
  if nullif(trim(coalesce(p_token, '')), '') is null then
    raise exception using message = 'TOKEN_REQUIRED', detail = '{}', errcode = 'P0001';
  end if;
  if p_platform is null or p_platform not in ('android', 'ios') then
    raise exception using message = 'BAD_PLATFORM', detail = '{}', errcode = 'P0001';
  end if;
  v_token := trim(p_token);

  select user_id into v_owner
  from public.device_tokens
  where token = v_token;
  if v_owner is not null and v_owner <> me.id then
    raise exception using message = 'TOKEN_OWNED_BY_OTHER', detail = '{}', errcode = 'P0001';
  end if;

  insert into public.device_tokens (token, godown_id, user_id, platform, updated_at)
  values (v_token, me.godown_id, me.id, p_platform, now())
  on conflict (token) do update
    set godown_id = excluded.godown_id,
        user_id = excluded.user_id,
        platform = excluded.platform,
        updated_at = now();

  delete from public.device_tokens
  where user_id = me.id
    and platform = p_platform
    and token <> v_token
    and updated_at < now() - interval '30 days';
end;
$$;

-- ---- 20. unregister_device_token ----

create or replace function public.unregister_device_token(p_token text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me public.profiles;
begin
  me := public.current_profile();
  if me is null or not me.active then
    raise exception using message = 'NOT_SIGNED_IN', detail = '{}', errcode = 'P0001';
  end if;

  delete from public.device_tokens
  where token = p_token and user_id = me.id;
end;
$$;

-- ---- 21. adjust_stock ----

create or replace function public.adjust_stock(
  p_rack uuid,
  p_sku uuid,
  p_new_qty integer,
  p_reason text
)
returns public.movements
language plpgsql
security definer
set search_path = public
as $$
declare
  me public.profiles;
  v_rack public.racks;
  v_sku public.skus;
  v_before integer;
  v_reserved integer;
  v_delta integer;
  v_after integer;
  v_reason text;
  v_move public.movements;
begin
  me := public.current_profile();
  if me is null or not me.active then
    raise exception using message = 'NOT_SIGNED_IN', detail = '{}', errcode = 'P0001';
  end if;
  if not public.has_perm('undo_any') then
    raise exception using message = 'MISSING_PERM',
      detail = jsonb_build_object('perm', 'undo_any')::text, errcode = 'P0001';
  end if;

  select * into v_rack from public.racks
    where id = p_rack and godown_id = me.godown_id and archived_at is null;
  if v_rack.id is null then
    raise exception using message = 'UNKNOWN_RACK', detail = '{}', errcode = 'P0001';
  end if;

  select * into v_sku from public.skus
    where id = p_sku and godown_id = me.godown_id;
  if v_sku.id is null then
    raise exception using message = 'UNKNOWN_ITEM', detail = '{}', errcode = 'P0001';
  end if;

  if p_new_qty is null or p_new_qty < 0 then
    raise exception using message = 'COUNT_NEGATIVE', detail = '{}', errcode = 'P0001';
  end if;

  v_reason := trim(coalesce(p_reason, ''));
  if char_length(v_reason) < 3 then
    raise exception using message = 'REASON_REQUIRED', detail = '{}', errcode = 'P0001';
  end if;

  insert into public.rack_stock (godown_id, rack_id, sku_id, qty_on_hand)
  values (me.godown_id, v_rack.id, v_sku.id, 0)
  on conflict (rack_id, sku_id) do nothing;

  select qty_on_hand, qty_reserved into v_before, v_reserved
  from public.rack_stock
  where rack_id = v_rack.id and sku_id = v_sku.id
  for update;

  if p_new_qty < v_reserved then
    raise exception using message = 'BELOW_RESERVED',
      detail = jsonb_build_object('reserved', v_reserved, 'rack', v_rack.code)::text,
      errcode = 'P0001';
  end if;
  if p_new_qty = v_before then
    raise exception using message = 'NOTHING_TO_CHANGE', detail = '{}', errcode = 'P0001';
  end if;

  v_after := p_new_qty;
  v_delta := abs(v_after - v_before);

  update public.rack_stock
    set qty_on_hand = v_after
    where rack_id = v_rack.id and sku_id = v_sku.id;

  insert into public.movements (
    godown_id, rack_id, sku_id, barcode, sku_name, rack_code, actor_name,
    type, qty, qty_before, qty_after, pack_mode, actor_id, session_id,
    sheet_id, sheet_line_id, note
  ) values (
    me.godown_id, v_rack.id, v_sku.id,
    v_sku.barcode, v_sku.name, v_rack.code, me.full_name,
    'adjust', v_delta, v_before, v_after, false, me.id, null,
    null, null,
    'Adjust: ' || v_reason
  ) returning * into v_move;

  update public.profiles set last_seen_at = now() where id = me.id;

  return v_move;
end;
$$;

-- ---- 22. set_permission ----

create or replace function public.set_permission(
  p_user uuid,
  p_permission public.permission_key,
  p_granted boolean
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me public.profiles;
  target public.profiles;
  old_val boolean;
begin
  me := public.current_profile();
  if me is null or not me.active then
    raise exception using message = 'NOT_SIGNED_IN', detail = '{}', errcode = 'P0001';
  end if;
  if not public.has_perm('manage_permissions') then
    raise exception using message = 'MISSING_PERM',
      detail = jsonb_build_object('perm', 'manage_permissions')::text, errcode = 'P0001';
  end if;
  if me.id = p_user and p_permission = 'manage_users' and p_granted = false then
    raise exception using message = 'CANNOT_DROP_OWN_MANAGE', detail = '{}', errcode = 'P0001';
  end if;

  select * into target from public.profiles where id = p_user;
  if target.godown_id <> me.godown_id then
    raise exception using message = 'WRONG_GODOWN', detail = '{}', errcode = 'P0001';
  end if;
  if target.role_template = 'admin' then
    raise exception using message = 'ADMIN_TICKS', detail = '{}', errcode = 'P0001';
  end if;

  select granted into old_val
  from public.user_permissions
  where user_id = p_user and permission = p_permission;

  insert into public.user_permissions (user_id, permission, granted, updated_by)
  values (p_user, p_permission, p_granted, me.id)
  on conflict (user_id, permission) do update
    set granted = excluded.granted,
        updated_at = now(),
        updated_by = excluded.updated_by;

  insert into public.permission_audit (
    godown_id, actor_id, target_user_id, permission, old_value, new_value
  ) values (
    me.godown_id, me.id, p_user, p_permission, coalesce(old_val, false), p_granted
  );
end;
$$;

-- ---- 23. apply_role_template (010 guards kept) ----

create or replace function public.apply_role_template(
  p_user uuid,
  p_template public.role_template
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me public.profiles;
  target public.profiles;
begin
  me := public.current_profile();
  if not public.has_perm('manage_users') then
    raise exception using message = 'MISSING_PERM',
      detail = jsonb_build_object('perm', 'manage_users')::text, errcode = 'P0001';
  end if;
  select * into target from public.profiles where id = p_user;
  if p_user = me.id then
    raise exception using message = 'CANNOT_CHANGE_OWN_ROLE', detail = '{}', errcode = 'P0001';
  end if;
  if p_template = 'admin' and me.role_template <> 'admin' then
    raise exception using message = 'MAKE_ADMIN_ONLY', detail = '{}', errcode = 'P0001';
  end if;
  if target.role_template = 'admin' and me.role_template <> 'admin' then
    raise exception using message = 'CHANGE_ADMIN_ONLY', detail = '{}', errcode = 'P0001';
  end if;
  if target.godown_id <> me.godown_id then
    raise exception using message = 'WRONG_GODOWN', detail = '{}', errcode = 'P0001';
  end if;
  if target.role_template = 'admin' and p_template <> 'admin' then
    perform 1 from public.profiles
      where godown_id = target.godown_id
        and role_template = 'admin'
        and active = true
        and id <> p_user;
    if not found then
      raise exception using message = 'CANNOT_DEMOTE_LAST_ADMIN', detail = '{}', errcode = 'P0001';
    end if;
  end if;

  update public.profiles
    set role_template = p_template
    where id = p_user;

  if p_template = 'admin' or public.has_perm('manage_permissions') then
    perform public.seed_permissions(p_user, p_template, me.id);
  end if;
end;
$$;

-- ---- 24. create_staff ----

create or replace function public.create_staff(
  p_name text,
  p_email text,
  p_password text,
  p_template public.role_template
)
returns uuid
language plpgsql
security definer
set search_path = public, auth, extensions
as $$
declare
  me public.profiles;
  new_id uuid;
  v_email text;
  v_name text;
begin
  me := public.current_profile();
  if me is null or not me.active then
    raise exception using message = 'NOT_SIGNED_IN', detail = '{}', errcode = 'P0001';
  end if;
  if not public.has_perm('manage_users') then
    raise exception using message = 'MISSING_PERM',
      detail = jsonb_build_object('perm', 'manage_users')::text, errcode = 'P0001';
  end if;

  v_name := trim(p_name);
  v_email := lower(trim(p_email));
  if v_name is null or v_name = '' then
    raise exception using message = 'NAME_REQUIRED', detail = '{}', errcode = 'P0001';
  end if;
  if v_email is null or position('@' in v_email) = 0 then
    raise exception using message = 'EMAIL_REQUIRED', detail = '{}', errcode = 'P0001';
  end if;
  if p_password is null or char_length(p_password) < 6 then
    raise exception using message = 'PASSWORD_MIN', detail = '{}', errcode = 'P0001';
  end if;
  if exists (
    select 1 from public.profiles
    where godown_id = me.godown_id and email = v_email
  ) then
    raise exception using message = 'EMAIL_TAKEN', detail = '{}', errcode = 'P0001';
  end if;
  if exists (select 1 from auth.users where lower(email) = v_email) then
    raise exception using message = 'EMAIL_TAKEN', detail = '{}', errcode = 'P0001';
  end if;

  new_id := gen_random_uuid();

  insert into auth.users (
    instance_id,
    id,
    aud,
    role,
    email,
    encrypted_password,
    email_confirmed_at,
    raw_app_meta_data,
    raw_user_meta_data,
    created_at,
    updated_at,
    confirmation_token,
    email_change,
    email_change_token_new,
    recovery_token
  ) values (
    '00000000-0000-0000-0000-000000000000',
    new_id,
    'authenticated',
    'authenticated',
    v_email,
    crypt(p_password, gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('full_name', v_name),
    now(),
    now(),
    '',
    '',
    '',
    ''
  );

  insert into auth.identities (
    user_id,
    identity_data,
    provider,
    provider_id,
    last_sign_in_at,
    created_at,
    updated_at
  ) values (
    new_id,
    jsonb_build_object('sub', new_id::text, 'email', v_email),
    'email',
    new_id::text,
    now(),
    now(),
    now()
  );

  insert into public.profiles (
    id, org_id, godown_id, full_name, email, role_template, active
  ) values (
    new_id, me.org_id, me.godown_id, v_name, v_email, p_template, true
  );

  perform public.seed_permissions(new_id, p_template, me.id);
  return new_id;
end;
$$;

-- ---- 25. reset_staff_password ----

create or replace function public.reset_staff_password(
  p_user uuid,
  p_password text
)
returns void
language plpgsql
security definer
set search_path = public, auth, extensions
as $$
declare
  me public.profiles;
  target public.profiles;
begin
  me := public.current_profile();
  if me is null or not me.active then
    raise exception using message = 'NOT_SIGNED_IN', detail = '{}', errcode = 'P0001';
  end if;
  if not public.has_perm('manage_users') then
    raise exception using message = 'MISSING_PERM',
      detail = jsonb_build_object('perm', 'manage_users')::text, errcode = 'P0001';
  end if;
  if p_password is null or char_length(p_password) < 6 then
    raise exception using message = 'PASSWORD_MIN', detail = '{}', errcode = 'P0001';
  end if;

  select * into target from public.profiles where id = p_user;
  if target.id is null or target.godown_id <> me.godown_id then
    raise exception using message = 'UNKNOWN_USER', detail = '{}', errcode = 'P0001';
  end if;

  update auth.users
    set encrypted_password = crypt(p_password, gen_salt('bf')),
        updated_at = now()
    where id = p_user;
  if not found then
    raise exception using message = 'UNKNOWN_USER', detail = '{}', errcode = 'P0001';
  end if;
end;
$$;

-- ---- 26. archive_rack ----

create or replace function public.archive_rack(p_rack_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me public.profiles;
  held integer;
begin
  me := public.current_profile();
  if not public.has_perm('archive_rack') then
    raise exception using message = 'MISSING_PERM',
      detail = jsonb_build_object('perm', 'archive_rack')::text, errcode = 'P0001';
  end if;
  select coalesce(sum(qty_on_hand), 0) into held
  from public.rack_stock
  where rack_id = p_rack_id;
  if held > 0 then
    raise exception using message = 'RACK_NOT_EMPTY',
      detail = jsonb_build_object('units', held)::text, errcode = 'P0001';
  end if;
  update public.racks
    set archived_at = now()
    where id = p_rack_id and godown_id = me.godown_id and archived_at is null;
  if not found then
    raise exception using message = 'UNKNOWN_RACK', detail = '{}', errcode = 'P0001';
  end if;
end;
$$;

notify pgrst, 'reload schema';
