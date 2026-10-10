-- InWhen migration 012 — SKU↔rack links, rack requests, overrides, audit.
-- Run AFTER 012a succeeded (uses rack_request_scope and the new
-- notification/sheet-event kinds). Idempotent where practical; RPC bodies
-- are replace-whole per 011.

-- ---- 1. sku_racks ----

create table if not exists public.sku_racks (
  sku_id uuid not null references public.skus (id),
  rack_id uuid not null references public.racks (id),
  godown_id uuid not null references public.godowns (id),
  created_by uuid not null references public.profiles (id),
  created_at timestamptz not null default now(),
  primary key (sku_id, rack_id)
);

comment on table public.sku_racks is 'Which racks a SKU is linked to. Replaced wholesale by set_sku_racks; never deleted by the app.';

alter table public.sku_racks enable row level security;

drop policy if exists sku_racks_select on public.sku_racks;
create policy sku_racks_select on public.sku_racks
  for select using (godown_id = public.current_godown_id());

grant select on public.sku_racks to authenticated;

-- ---- 2. rack_requests ----

create table if not exists public.rack_requests (
  id uuid primary key default gen_random_uuid(),
  godown_id uuid not null references public.godowns (id),
  sku_id uuid not null references public.skus (id),
  requested_by uuid not null references public.profiles (id),
  reason text not null,
  proposed_rack_id uuid references public.racks (id),
  scope public.rack_request_scope not null,
  sheet_id uuid references public.sheets (id),
  status public.request_status not null default 'pending',
  decided_by uuid references public.profiles (id),
  decided_at timestamptz,
  decided_rack_id uuid references public.racks (id),
  decided_scope public.rack_request_scope,
  reject_reason text,
  created_at timestamptz not null default now()
);

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'rack_requests_one_time_sheet_check') then
    alter table public.rack_requests
      add constraint rack_requests_one_time_sheet_check
      check (scope <> 'one_time' or sheet_id is not null);
  end if;
end $$;

comment on table public.rack_requests is 'Rack requests from pickers, decided by managers. Never deleted.';
comment on column public.rack_requests.proposed_rack_id is 'Rack the picker suggested, if any.';
comment on column public.rack_requests.sheet_id is 'Required for one_time scope; null for permanent.';
comment on column public.rack_requests.decided_rack_id is 'Rack the manager approved, if any.';
comment on column public.rack_requests.decided_scope is 'Scope the manager approved with.';

create unique index if not exists rack_requests_pending_sheet_uidx
  on public.rack_requests (sku_id, sheet_id)
  where status = 'pending';

create unique index if not exists rack_requests_pending_permanent_uidx
  on public.rack_requests (sku_id)
  where status = 'pending' and scope = 'permanent';

drop trigger if exists rack_requests_no_delete on public.rack_requests;
create trigger rack_requests_no_delete
  before delete on public.rack_requests
  for each row execute function public.forbid_sheet_delete();

alter table public.rack_requests enable row level security;

drop policy if exists rack_requests_select on public.rack_requests;
create policy rack_requests_select on public.rack_requests
  for select using (godown_id = public.current_godown_id());

grant select on public.rack_requests to authenticated;

-- ---- 3. sku_rack_overrides ----

create table if not exists public.sku_rack_overrides (
  sheet_id uuid not null references public.sheets (id) on delete restrict,
  sku_id uuid not null references public.skus (id),
  rack_id uuid not null references public.racks (id),
  granted_by uuid not null references public.profiles (id),
  created_at timestamptz not null default now(),
  primary key (sheet_id, sku_id, rack_id)
);

comment on table public.sku_rack_overrides is 'One-time rack grants for a specific sheet line. Never deleted.';

alter table public.sku_rack_overrides enable row level security;

drop policy if exists sku_rack_overrides_select on public.sku_rack_overrides;
create policy sku_rack_overrides_select on public.sku_rack_overrides
  for select using (
    exists (
      select 1 from public.sheets s
      where s.id = sku_rack_overrides.sheet_id
        and s.godown_id = public.current_godown_id()
    )
  );

grant select on public.sku_rack_overrides to authenticated;

-- ---- 4. sku_rack_audit ----

create table if not exists public.sku_rack_audit (
  sku_id uuid not null references public.skus (id),
  actor_id uuid not null references public.profiles (id),
  before uuid[] not null default '{}',
  after uuid[] not null,
  created_at timestamptz not null default now()
);

comment on table public.sku_rack_audit is 'Append-only log of set_sku_racks calls.';

alter table public.sku_rack_audit enable row level security;

drop policy if exists sku_rack_audit_select on public.sku_rack_audit;
create policy sku_rack_audit_select on public.sku_rack_audit
  for select using (
    exists (
      select 1 from public.skus k
      where k.id = sku_rack_audit.sku_id
        and k.godown_id = public.current_godown_id()
    )
  );

grant select on public.sku_rack_audit to authenticated;

-- ---- 5. template_permissions + backfill ----

create or replace function public.template_permissions(p public.role_template)
returns public.permission_key[]
language sql
immutable
as $$
  select case p
    when 'admin' then enum_range(null::public.permission_key)
    when 'manager' then (
      select array_agg(k order by k)
      from unnest(enum_range(null::public.permission_key)) as k
      where k <> 'manage_permissions'
        and k <> 'pick_sheet'
    )
    when 'floor_manager' then array[
      'create_sheet', 'assign_sheet', 'confirm_receipt',
      'resolve_issue', 'request_catalog', 'find_stock', 'request_rack'
    ]::public.permission_key[]
    when 'picker' then array[
      'pick_sheet'
    ]::public.permission_key[]
    when 'supervisor' then array[
      'stock_in','stock_out','find_stock','view_history',
      'create_sku','edit_sku','create_rack','edit_rack',
      'undo_own'
    ]::public.permission_key[]
    when 'floor' then array[
      'stock_in','stock_out','find_stock','view_history','undo_own'
    ]::public.permission_key[]
    else array[]::public.permission_key[]
  end
$$;

-- Grant the two new keys from each user's (possibly migrated) template.
-- Existing ticks are untouched (on conflict do nothing).
insert into public.user_permissions (user_id, permission, granted)
select
  p.id,
  k.permission,
  (k.permission = any (public.template_permissions(p.role_template)))
from public.profiles p
cross join (
  values
    ('request_rack'::public.permission_key),
    ('allocate_rack'::public.permission_key)
) as k (permission)
on conflict (user_id, permission) do nothing;

-- ---- 6. create_sku ----

create or replace function public.create_sku(
  p_barcode text,
  p_name text,
  p_sku_code text,
  p_pack_qty integer,
  p_rack_ids uuid[]
)
returns public.skus
language plpgsql
security definer
set search_path = public
as $$
declare
  me public.profiles;
  v_barcode text;
  v_name text;
  v_sku_code text;
  v_racks uuid[];
  v_sku public.skus;
begin
  me := public.current_profile();
  if me is null or not me.active then
    raise exception using message = 'NOT_SIGNED_IN', detail = '{}', errcode = 'P0001';
  end if;
  if not public.has_perm('create_sku') then
    raise exception using message = 'MISSING_PERM',
      detail = jsonb_build_object('perm', 'create_sku')::text, errcode = 'P0001';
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

  v_racks := (select array_agg(distinct r) from unnest(p_rack_ids) as r);
  if v_racks is null or array_length(v_racks, 1) is null then
    raise exception using message = 'RACKS_REQUIRED', detail = '{}', errcode = 'P0001';
  end if;
  if (
    select count(*) from public.racks
    where id = any (v_racks)
      and godown_id = me.godown_id
      and archived_at is null
  ) <> array_length(v_racks, 1) then
    raise exception using message = 'UNKNOWN_RACK', detail = '{}', errcode = 'P0001';
  end if;

  select * into v_sku from public.skus
  where godown_id = me.godown_id and barcode = v_barcode;
  if v_sku.id is not null then
    raise exception using message = 'IN_CATALOG',
      detail = jsonb_build_object('name', v_sku.name)::text, errcode = 'P0001';
  end if;
  select * into v_sku from public.skus
  where godown_id = me.godown_id and sku_code = v_sku_code;
  if v_sku.id is not null then
    raise exception using message = 'SKU_TAKEN', detail = '{}', errcode = 'P0001';
  end if;

  insert into public.skus (
    godown_id, barcode, sku_code, name, pack_qty, created_by
  ) values (
    me.godown_id, v_barcode, v_sku_code, v_name, p_pack_qty, me.id
  ) returning * into v_sku;

  insert into public.sku_racks (sku_id, rack_id, godown_id, created_by)
  select v_sku.id, r, me.godown_id, me.id
  from unnest(v_racks) as r;

  return v_sku;
end;
$$;

-- ---- 7. set_sku_racks ----

create or replace function public.set_sku_racks(
  p_sku uuid,
  p_rack_ids uuid[]
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me public.profiles;
  v_sku public.skus;
  v_racks uuid[];
  v_before uuid[];
begin
  me := public.current_profile();
  if me is null or not me.active then
    raise exception using message = 'NOT_SIGNED_IN', detail = '{}', errcode = 'P0001';
  end if;
  if not public.has_perm('edit_sku') then
    raise exception using message = 'MISSING_PERM',
      detail = jsonb_build_object('perm', 'edit_sku')::text, errcode = 'P0001';
  end if;

  select * into v_sku from public.skus
  where id = p_sku and godown_id = me.godown_id;
  if v_sku.id is null then
    raise exception using message = 'UNKNOWN_ITEM', detail = '{}', errcode = 'P0001';
  end if;

  v_racks := (select array_agg(distinct r) from unnest(p_rack_ids) as r);
  if v_racks is null or array_length(v_racks, 1) is null then
    raise exception using message = 'RACKS_REQUIRED', detail = '{}', errcode = 'P0001';
  end if;
  if (
    select count(*) from public.racks
    where id = any (v_racks)
      and godown_id = me.godown_id
      and archived_at is null
  ) <> array_length(v_racks, 1) then
    raise exception using message = 'UNKNOWN_RACK', detail = '{}', errcode = 'P0001';
  end if;

  select coalesce(array_agg(rack_id), '{}'::uuid[]) into v_before
  from public.sku_racks where sku_id = p_sku;

  delete from public.sku_racks where sku_id = p_sku;

  insert into public.sku_racks (sku_id, rack_id, godown_id, created_by)
  select p_sku, r, me.godown_id, me.id
  from unnest(v_racks) as r;

  insert into public.sku_rack_audit (sku_id, actor_id, before, after)
  values (p_sku, me.id, v_before, v_racks);
end;
$$;

-- ---- 8. approve_catalog_request gains p_rack_ids ----

drop function if exists public.approve_catalog_request(uuid, text, text, integer);

create or replace function public.approve_catalog_request(
  p_request uuid,
  p_rack_ids uuid[],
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
  v_racks uuid[];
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

  v_racks := (select array_agg(distinct r) from unnest(p_rack_ids) as r);
  if v_racks is null or array_length(v_racks, 1) is null then
    raise exception using message = 'RACKS_REQUIRED', detail = '{}', errcode = 'P0001';
  end if;
  if (
    select count(*) from public.racks
    where id = any (v_racks)
      and godown_id = me.godown_id
      and archived_at is null
  ) <> array_length(v_racks, 1) then
    raise exception using message = 'UNKNOWN_RACK', detail = '{}', errcode = 'P0001';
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

  insert into public.sku_racks (sku_id, rack_id, godown_id, created_by)
  select v_sku.id, r, me.godown_id, me.id
  from unnest(v_racks) as r;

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

-- ---- 9. add_sheet_line: IN branch requires a link or an override ----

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

-- ---- 10. resolve_issue: rack_changed new rack must be linked or overridden ----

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

-- ---- 11. request_rack ----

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
      'item', v_sku.name,
      'rack', case when v_rack.id is not null then v_rack.code else null end,
      'scope', p_scope::text,
      'reason', v_reason,
      'requester', me.full_name));

  return v_req;
end;
$$;

-- ---- 12. approve_rack_request ----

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
      'item', v_sku.name, 'rack', v_rack.code, 'scope', p_scope::text));

  return v_req;
end;
$$;

-- ---- 13. reject_rack_request ----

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
    jsonb_build_object('item', v_sku.name, 'reason', v_reason));

  return v_req;
end;
$$;

-- ---- 14. v_sku_racks ----

drop view if exists public.v_sku_racks;
create view public.v_sku_racks as
  select
    sr.sku_id,
    sr.rack_id,
    r.code as rack_code,
    r.fill_level,
    coalesce(rs.qty_on_hand, 0) as qty_on_hand,
    coalesce(rs.qty_on_hand, 0) - coalesce(rs.qty_reserved, 0) as qty_available
  from public.sku_racks sr
  join public.racks r on r.id = sr.rack_id
  left join public.rack_stock rs
    on rs.rack_id = sr.rack_id and rs.sku_id = sr.sku_id;

alter view public.v_sku_racks set (security_invoker = true);
grant select on public.v_sku_racks to authenticated;

-- ---- 15. grants, skus insert lockdown, reload ----

grant execute on function public.create_sku(text, text, text, integer, uuid[]) to authenticated;
grant execute on function public.set_sku_racks(uuid, uuid[]) to authenticated;
grant execute on function public.request_rack(uuid, text, public.rack_request_scope, uuid, uuid) to authenticated;
grant execute on function public.approve_rack_request(uuid, uuid, public.rack_request_scope) to authenticated;
grant execute on function public.reject_rack_request(uuid, text) to authenticated;
grant execute on function public.approve_catalog_request(uuid, uuid[], text, text, integer) to authenticated;

revoke insert on public.skus from authenticated;
drop policy if exists skus_insert on public.skus;

notify pgrst, 'reload schema';
