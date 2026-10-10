-- InWhen migration 013 — rack-request id on the notification params.
-- Run AFTER 012 succeeded. `notifications` has no FK for rack requests (the
-- request_id column points at catalog_requests), so the id that the client
-- routes on (§20) rides in params. Params are immutable once written, so the
-- three RPCs are replaced with identical bodies plus the key. Signatures
-- are unchanged, so their EXECUTE grants carry over.

create or replace function public.request_rack(
  p_sku uuid,
  p_reason text,
  p_scope public.rack_request_scope,
  p_sheet uuid default null,
  p_proposed_rack uuid default null
)
returns public.rack_requests
language plpgsql
security definer
set search_path = public
as $$
declare
  me public.profiles;
  v_sku public.skus;
  v_sheet public.sheets;
  v_rack public.racks;
  v_req public.rack_requests;
  v_reason text;
begin
  me := public.current_profile();
  if me is null or not me.active then
    raise exception using message = 'NOT_SIGNED_IN', detail = '{}', errcode = 'P0001';
  end if;
  if not public.has_perm('request_rack') then
    raise exception using message = 'MISSING_PERM',
      detail = jsonb_build_object('perm', 'request_rack')::text, errcode = 'P0001';
  end if;

  v_reason := nullif(trim(coalesce(p_reason, '')), '');
  if v_reason is null or char_length(v_reason) < 3 then
    raise exception using message = 'REASON_REQUIRED', detail = '{}', errcode = 'P0001';
  end if;

  select * into v_sku from public.skus
  where id = p_sku and godown_id = me.godown_id;
  if v_sku.id is null then
    raise exception using message = 'UNKNOWN_ITEM', detail = '{}', errcode = 'P0001';
  end if;

  if p_scope = 'one_time' then
    if p_sheet is null then
      raise exception using message = 'NEED_SHEET', detail = '{}', errcode = 'P0001';
    end if;
    select * into v_sheet from public.sheets
    where id = p_sheet and godown_id = me.godown_id;
    if v_sheet.id is null then
      raise exception using message = 'UNKNOWN_SHEET', detail = '{}', errcode = 'P0001';
    end if;
    if v_sheet.status not in ('draft', 'open') then
      raise exception using message = 'SHEET_STATUS',
        detail = jsonb_build_object('status', v_sheet.status)::text, errcode = 'P0001';
    end if;
  end if;

  if p_proposed_rack is not null then
    select * into v_rack from public.racks
    where id = p_proposed_rack and godown_id = me.godown_id;
    if v_rack.id is null or v_rack.archived_at is not null then
      raise exception using message = 'UNKNOWN_RACK', detail = '{}', errcode = 'P0001';
    end if;
    if exists (
      select 1 from public.sku_racks sr
      where sr.sku_id = v_sku.id and sr.rack_id = v_rack.id
    ) then
      raise exception using message = 'RACK_ALREADY_LINKED',
        detail = jsonb_build_object('rack', v_rack.code, 'item', v_sku.name)::text,
        errcode = 'P0001';
    end if;
  end if;

  if exists (
    select 1 from public.rack_requests r
    where r.status = 'pending'
      and r.sku_id = v_sku.id
      and (
        (r.scope = 'permanent' and p_scope = 'permanent')
        or (p_scope = 'one_time' and r.sheet_id = p_sheet)
      )
  ) then
    raise exception using message = 'ALREADY_RAISED', detail = '{}', errcode = 'P0001';
  end if;

  insert into public.rack_requests (
    godown_id, sku_id, requested_by, reason,
    proposed_rack_id, scope, sheet_id, status
  ) values (
    me.godown_id, v_sku.id, me.id, v_reason,
    p_proposed_rack, p_scope, p_sheet, 'pending'
  ) returning * into v_req;

  perform public.notify_perm_holders(
    me.godown_id, 'allocate_rack', 'rack_request',
    'Rack requested: ' || v_sku.name,
    v_sku.name || ' · ' || p_scope::text
      || case when v_rack.id is not null then ' → ' || v_rack.code else '' end
      || ' · by ' || me.full_name,
    p_sheet, null, null, null,
    jsonb_build_object(
      'rackRequestId', v_req.id,
      'item', v_sku.name,
      'rack', case when v_rack.id is not null then v_rack.code else null end,
      'scope', p_scope::text,
      'reason', v_reason,
      'requester', me.full_name));

  return v_req;
end;
$$;

create or replace function public.approve_rack_request(
  p_request uuid,
  p_rack uuid,
  p_scope public.rack_request_scope
)
returns public.rack_requests
language plpgsql
security definer
set search_path = public
as $$
declare
  me public.profiles;
  v_req public.rack_requests;
  v_sku public.skus;
  v_rack public.racks;
begin
  me := public.current_profile();
  if me is null or not me.active then
    raise exception using message = 'NOT_SIGNED_IN', detail = '{}', errcode = 'P0001';
  end if;
  if not public.has_perm('allocate_rack') then
    raise exception using message = 'MISSING_PERM',
      detail = jsonb_build_object('perm', 'allocate_rack')::text, errcode = 'P0001';
  end if;

  select * into v_req from public.rack_requests where id = p_request for update;
  if v_req.id is null or v_req.godown_id <> me.godown_id then
    raise exception using message = 'UNKNOWN_REQUEST', detail = '{}', errcode = 'P0001';
  end if;
  if v_req.status <> 'pending' then
    raise exception using message = 'REQUEST_ALREADY_REVIEWED',
      detail = jsonb_build_object('status', v_req.status)::text, errcode = 'P0001';
  end if;

  select * into v_sku from public.skus
  where id = v_req.sku_id and godown_id = me.godown_id;
  if v_sku.id is null then
    raise exception using message = 'UNKNOWN_ITEM', detail = '{}', errcode = 'P0001';
  end if;

  select * into v_rack from public.racks
  where id = p_rack and godown_id = me.godown_id;
  if v_rack.id is null or v_rack.archived_at is not null then
    raise exception using message = 'UNKNOWN_RACK', detail = '{}', errcode = 'P0001';
  end if;

  if p_scope = 'permanent' then
    if exists (
      select 1 from public.sku_racks sr
      where sr.sku_id = v_sku.id and sr.rack_id = v_rack.id
    ) then
      raise exception using message = 'RACK_ALREADY_LINKED',
        detail = jsonb_build_object('rack', v_rack.code, 'item', v_sku.name)::text,
        errcode = 'P0001';
    end if;
    insert into public.sku_racks (sku_id, rack_id, godown_id, created_by)
    values (v_sku.id, v_rack.id, me.godown_id, me.id);
  else
    if v_req.sheet_id is null then
      raise exception using message = 'NEED_SHEET', detail = '{}', errcode = 'P0001';
    end if;
    insert into public.sku_rack_overrides (sheet_id, sku_id, rack_id, granted_by)
    values (v_req.sheet_id, v_sku.id, v_rack.id, me.id)
    on conflict (sheet_id, sku_id, rack_id) do nothing;
  end if;

  update public.rack_requests
    set status = 'approved', decided_by = me.id, decided_at = now(),
        decided_rack_id = v_rack.id, decided_scope = p_scope
    where id = p_request
    returning * into v_req;

  perform public.notify_user(
    v_req.requested_by, 'rack_request_approved',
    'Rack approved: ' || v_sku.name,
    v_sku.name || ' → ' || v_rack.code || ' · ' || p_scope::text,
    v_req.sheet_id, null, null, null,
    jsonb_build_object(
      'rackRequestId', v_req.id,
      'item', v_sku.name, 'rack', v_rack.code, 'scope', p_scope::text));

  return v_req;
end;
$$;

create or replace function public.reject_rack_request(
  p_request uuid,
  p_reason text
)
returns public.rack_requests
language plpgsql
security definer
set search_path = public
as $$
declare
  me public.profiles;
  v_req public.rack_requests;
  v_sku public.skus;
  v_reason text;
begin
  me := public.current_profile();
  if me is null or not me.active then
    raise exception using message = 'NOT_SIGNED_IN', detail = '{}', errcode = 'P0001';
  end if;
  if not public.has_perm('allocate_rack') then
    raise exception using message = 'MISSING_PERM',
      detail = jsonb_build_object('perm', 'allocate_rack')::text, errcode = 'P0001';
  end if;

  select * into v_req from public.rack_requests where id = p_request for update;
  if v_req.id is null or v_req.godown_id <> me.godown_id then
    raise exception using message = 'UNKNOWN_REQUEST', detail = '{}', errcode = 'P0001';
  end if;
  if v_req.status <> 'pending' then
    raise exception using message = 'REQUEST_ALREADY_REVIEWED',
      detail = jsonb_build_object('status', v_req.status)::text, errcode = 'P0001';
  end if;

  v_reason := nullif(trim(coalesce(p_reason, '')), '');
  if v_reason is null then
    raise exception using message = 'REASON_REQUIRED', detail = '{}', errcode = 'P0001';
  end if;

  select * into v_sku from public.skus
  where id = v_req.sku_id and godown_id = me.godown_id;
  if v_sku.id is null then
    raise exception using message = 'UNKNOWN_ITEM', detail = '{}', errcode = 'P0001';
  end if;

  update public.rack_requests
    set status = 'rejected', decided_by = me.id, decided_at = now(),
        reject_reason = v_reason
    where id = p_request
    returning * into v_req;

  perform public.notify_user(
    v_req.requested_by, 'rack_request_rejected',
    'Rack request declined: ' || v_sku.name,
    v_sku.name || ' · ' || v_reason,
    v_req.sheet_id, null, null, null,
    jsonb_build_object('rackRequestId', v_req.id,
      'item', v_sku.name, 'reason', v_reason));

  return v_req;
end;
$$;

notify pgrst, 'reload schema';
