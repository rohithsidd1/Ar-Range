-- InWhen migration 014 — poll deltas.
-- Run AFTER 013. Adds updated_at with a touch trigger to rack_stock,
-- sheet_lines, sheet_issues, catalog_requests, rack_requests and
-- backlog_items (only sheets had one), the single poll_changes(p_since)
-- RPC used by the 20 s poll, and re-grants for the 012 functions (a
-- partial 012 run leaves them without EXECUTE, which PostgREST reports
-- as 404 on the RPC endpoint). Fully idempotent: safe to re-run whole.

-- ---- rack_stock.updated_at ----
alter table public.rack_stock
  add column if not exists updated_at timestamptz not null default now();

create or replace function public.touch_rack_stock()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists rack_stock_touch on public.rack_stock;
create trigger rack_stock_touch
before insert or update on public.rack_stock
for each row execute function public.touch_rack_stock();

create index if not exists rack_stock_updated_idx
  on public.rack_stock (godown_id, updated_at desc);

-- ---- updated_at on the polled tables ----
-- sheets already has updated_at + sheets_touch (005). These five never got
-- one, so poll_changes' `updated_at > p_since` filters fail with 42703
-- without them. Existing rows take now() as their stamp (one slightly
-- larger first delta, merged by id on the client).
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

alter table public.sheet_lines
  add column if not exists updated_at timestamptz not null default now();
drop trigger if exists sheet_lines_touch on public.sheet_lines;
create trigger sheet_lines_touch
before update on public.sheet_lines
for each row execute function public.touch_updated_at();
create index if not exists sheet_lines_updated_idx
  on public.sheet_lines (godown_id, updated_at desc);

alter table public.sheet_issues
  add column if not exists updated_at timestamptz not null default now();
drop trigger if exists sheet_issues_touch on public.sheet_issues;
create trigger sheet_issues_touch
before update on public.sheet_issues
for each row execute function public.touch_updated_at();
create index if not exists sheet_issues_updated_idx
  on public.sheet_issues (godown_id, updated_at desc);

alter table public.catalog_requests
  add column if not exists updated_at timestamptz not null default now();
drop trigger if exists catalog_requests_touch on public.catalog_requests;
create trigger catalog_requests_touch
before update on public.catalog_requests
for each row execute function public.touch_updated_at();
create index if not exists catalog_requests_updated_idx
  on public.catalog_requests (godown_id, updated_at desc);

alter table public.rack_requests
  add column if not exists updated_at timestamptz not null default now();
drop trigger if exists rack_requests_touch on public.rack_requests;
create trigger rack_requests_touch
before update on public.rack_requests
for each row execute function public.touch_updated_at();
create index if not exists rack_requests_updated_idx
  on public.rack_requests (godown_id, updated_at desc);

alter table public.backlog_items
  add column if not exists updated_at timestamptz not null default now();
drop trigger if exists backlog_items_touch on public.backlog_items;
create trigger backlog_items_touch
before update on public.backlog_items
for each row execute function public.touch_updated_at();
create index if not exists backlog_items_updated_idx
  on public.backlog_items (godown_id, updated_at desc);

-- ---- poll_changes ----
-- Returns rows changed after p_since for the caller's godown, plus the
-- current picker-status list. Deleted/archived rows are not returned;
-- the client merges deltas by id and takes a full snapshot on login,
-- foreground after > 10 min, or pull-to-refresh.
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
        l.replaced_by_line_id, l.backlog_item_id, l.updated_at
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

revoke all on function public.poll_changes(timestamptz) from public;
grant execute on function public.poll_changes(timestamptz) to authenticated;

-- ---- re-grants for the 012 functions ----
-- A partial 012 run (functions created, grants at the end of the file never
-- reached) leaves the new signatures without EXECUTE for authenticated.
-- PostgREST hides ungranted functions, so the app sees 404 on the RPC
-- endpoint and can only show its generic error. Re-issuing is harmless.
grant execute on function public.create_sku(text, text, text, integer, uuid[]) to authenticated;
grant execute on function public.set_sku_racks(uuid, uuid[]) to authenticated;
grant execute on function public.request_rack(uuid, text, public.rack_request_scope, uuid, uuid) to authenticated;
grant execute on function public.approve_rack_request(uuid, uuid, public.rack_request_scope) to authenticated;
grant execute on function public.reject_rack_request(uuid, text) to authenticated;
grant execute on function public.approve_catalog_request(uuid, uuid[], text, text, integer) to authenticated;

notify pgrst, 'reload schema';
