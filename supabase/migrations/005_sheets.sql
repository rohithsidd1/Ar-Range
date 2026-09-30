-- AR Range sheets migration — tables, views, helpers, RLS, storage, data migration.
-- Run AFTER 004 succeeded.

-- ---- 1. Column additions (additive only) ----

-- Reservation counter for outward sheets (SPEC section 7).
alter table public.rack_stock
  add column if not exists qty_reserved integer not null default 0;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'rack_stock_reserved_check') then
    alter table public.rack_stock
      add constraint rack_stock_reserved_check
      check (qty_reserved >= 0 and qty_reserved <= qty_on_hand);
  end if;
end $$;

-- Rack QR + fill level (SPEC section 10).
alter table public.racks
  add column if not exists fill_level smallint not null default 0;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'racks_fill_level_check') then
    alter table public.racks
      add constraint racks_fill_level_check
      check (fill_level between 0 and 4);
  end if;
end $$;

alter table public.racks
  add column if not exists fill_updated_at timestamptz;

alter table public.racks
  add column if not exists fill_updated_by uuid references public.profiles (id);

alter table public.racks
  add column if not exists qr_token uuid not null default gen_random_uuid();

create unique index if not exists racks_qr_token_uidx on public.racks (qr_token);

-- SKU photo (SPEC sections 13 and 14).
alter table public.skus
  add column if not exists image_path text;

-- Sheet linkage on movements (SPEC section 7). FKs added in section 3.
alter table public.movements
  add column if not exists sheet_id uuid;

alter table public.movements
  add column if not exists sheet_line_id uuid;

-- ---- 2. New tables ----

create table if not exists public.sheet_counters (
  godown_id uuid not null references public.godowns (id),
  type public.sheet_type not null,
  last_no integer not null default 0,
  created_at timestamptz not null default now(),
  primary key (godown_id, type)
);

create table if not exists public.sheets (
  id uuid primary key default gen_random_uuid(),
  godown_id uuid not null references public.godowns (id),
  type public.sheet_type not null,
  number text not null,
  status public.sheet_status not null default 'draft',
  created_by uuid not null references public.profiles (id),
  assigned_to uuid references public.profiles (id),
  assigned_by uuid references public.profiles (id),
  assigned_at timestamptz,
  started_at timestamptz,
  picked_at timestamptz,
  completed_at timestamptz,
  completed_by uuid references public.profiles (id),
  cancelled_at timestamptz,
  cancelled_by uuid references public.profiles (id),
  cancel_reason text,
  note text not null default '',
  line_count integer not null default 0,
  unit_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (godown_id, number)
);

create table if not exists public.sheet_lines (
  id uuid primary key default gen_random_uuid(),
  godown_id uuid not null references public.godowns (id),
  sheet_id uuid not null references public.sheets (id) on delete restrict,
  position integer not null,
  sku_id uuid not null references public.skus (id),
  rack_id uuid not null references public.racks (id),
  barcode text not null,
  sku_name text not null,
  rack_code text not null,
  qty_units integer not null check (qty_units > 0),
  pack_mode boolean not null default false,
  pack_qty integer not null default 1 check (pack_qty >= 1),
  box_count integer check (box_count is null or box_count >= 1),
  status public.line_status not null default 'pending',
  picked_qty integer check (picked_qty is null or picked_qty >= 0),
  confirmed_at timestamptz,
  confirmed_by uuid references public.profiles (id),
  movement_id bigint references public.movements (id),
  replaced_by_line_id uuid references public.sheet_lines (id),
  created_at timestamptz not null default now(),
  unique (sheet_id, position)
);

create table if not exists public.sheet_issues (
  id uuid primary key default gen_random_uuid(),
  godown_id uuid not null references public.godowns (id),
  sheet_id uuid not null references public.sheets (id) on delete restrict,
  line_id uuid not null references public.sheet_lines (id) on delete restrict,
  raised_by uuid not null references public.profiles (id),
  kind public.issue_kind not null,
  note text not null default '',
  voice_path text,
  counted_qty integer check (counted_qty is null or counted_qty >= 0),
  status public.issue_status not null default 'open',
  resolution public.issue_resolution,
  resolved_by uuid references public.profiles (id),
  resolved_at timestamptz,
  resolution_note text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.sheet_events (
  id bigint generated always as identity primary key,
  godown_id uuid not null references public.godowns (id),
  sheet_id uuid not null references public.sheets (id) on delete restrict,
  line_id uuid references public.sheet_lines (id) on delete restrict,
  actor_id uuid not null references public.profiles (id),
  kind public.sheet_event_kind not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.catalog_requests (
  id uuid primary key default gen_random_uuid(),
  godown_id uuid not null references public.godowns (id),
  requested_by uuid not null references public.profiles (id),
  barcode text not null,
  name text not null,
  sku_code text not null,
  pack_qty integer not null default 1 check (pack_qty >= 1),
  note text not null default '',
  status public.request_status not null default 'pending',
  reviewed_by uuid references public.profiles (id),
  reviewed_at timestamptz,
  reject_reason text,
  created_sku_id uuid references public.skus (id),
  created_at timestamptz not null default now()
);

-- One pending request per barcode per godown (SPEC section 9).
create unique index if not exists catalog_requests_pending_barcode_uidx
  on public.catalog_requests (godown_id, barcode)
  where status = 'pending';

create table if not exists public.notifications (
  id bigint generated always as identity primary key,
  godown_id uuid not null references public.godowns (id),
  user_id uuid not null references public.profiles (id),
  kind public.notification_kind not null,
  title text not null,
  body text not null default '',
  sheet_id uuid references public.sheets (id) on delete restrict,
  line_id uuid references public.sheet_lines (id) on delete restrict,
  issue_id uuid references public.sheet_issues (id) on delete restrict,
  request_id uuid references public.catalog_requests (id) on delete restrict,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.device_tokens (
  token text primary key,
  godown_id uuid not null references public.godowns (id),
  user_id uuid not null references public.profiles (id) on delete cascade,
  platform text not null check (platform in ('android', 'ios')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Comments: every table and every non-obvious column.
comment on table public.sheet_counters is 'Monotonic sheet numbering per godown per type (SPEC section 3). last_no never goes back; cancelled numbers stay consumed.';
comment on column public.sheet_counters.last_no is 'Last consumed number for (godown_id, type). next_sheet_number() increments under lock.';

comment on table public.sheets is 'Work orders for pickers: FM writes what, picker executes, stock moves on confirm (SPEC sections 1, 4, 5, 6). Never deleted.';
comment on column public.sheets.number is 'Human number IN-0001 / OUT-0001, unique per godown, monotonic, never reused.';
comment on column public.sheets.assigned_to is 'Exactly one picker, or null when unassigned.';
comment on column public.sheets.line_count is 'Maintained by the sheet RPCs, never by the app (SPEC section 7).';
comment on column public.sheets.unit_count is 'Maintained by the sheet RPCs, never by the app (SPEC section 7).';

comment on table public.sheet_lines is 'One SKU on one rack within a sheet (SPEC section 3). Stock moves only when a line is confirmed.';
comment on column public.sheet_lines.barcode is 'Snapshot of the SKU barcode at line creation.';
comment on column public.sheet_lines.sku_name is 'Snapshot of the SKU name at line creation; history stays readable after renames.';
comment on column public.sheet_lines.rack_code is 'Snapshot of the rack code at line creation.';
comment on column public.sheet_lines.qty_units is 'Units the picker must move (boxes x units-per-box resolved to units at line creation).';
comment on column public.sheet_lines.pack_mode is 'True when the FM entered the qty as boxes; informational, qty_units is authoritative.';
comment on column public.sheet_lines.pack_qty is 'Units per box used for this line (editable copy of the catalog pack_qty).';
comment on column public.sheet_lines.box_count is 'Boxes entered by the FM, if pack_mode was used.';
comment on column public.sheet_lines.picked_qty is 'Count the picker actually confirmed; null until done.';
comment on column public.sheet_lines.movement_id is 'The exactly-one movements row written when this line was confirmed (SPEC section 7).';
comment on column public.sheet_lines.replaced_by_line_id is 'Rack-changed resolutions cancel this line and link to the replacement pending line (SPEC section 8).';

comment on table public.sheet_issues is 'Picker escalations on a line, resolved by FM/Manager (SPEC section 8). Never deleted.';
comment on column public.sheet_issues.voice_path is 'Storage object path in the voice-notes bucket (SPEC section 14).';
comment on column public.sheet_issues.counted_qty is 'What the picker counted at the rack; used by the accepted_count resolution.';
comment on column public.sheet_issues.resolution is 'Exactly one of accepted_count, rack_changed, sent_back, dismissed; null until resolved.';

comment on table public.sheet_events is 'Append-only log of every transition on a sheet: who, what, when (SPEC section 3). Never deleted.';
comment on column public.sheet_events.payload is 'Extra context for the event (e.g. old/new status, picker ids, counts).';

comment on table public.catalog_requests is 'FM requests for unknown barcodes; Manager/Admin approves (creates the SKU) or rejects with a reason (SPEC section 9). Never deleted.';
comment on column public.catalog_requests.sku_code is 'Requested SKU code; defaults to barcode uppercased when the app leaves it blank.';
comment on column public.catalog_requests.created_sku_id is 'SKU created by the approval, set in the same transaction (SPEC section 9).';

comment on table public.notifications is 'Per-user in-app notification rows for the SPEC section 11 matrix. Push (Prompt 11) is a trigger on insert; this table always works without push.';
comment on column public.notifications.read_at is 'Null until read; the only column the recipient may update.';

comment on table public.device_tokens is 'FCM token per user per device, Android first (SPEC sections 3 and 12). Read by the Prompt 11 Edge Function.';
comment on column public.device_tokens.token is 'FCM registration token; primary key so one device row is replaced on refresh.';

comment on column public.rack_stock.qty_reserved is 'Units promised to OUT sheets but not yet picked (SPEC section 7). Only the sheet RPCs change it. Invariant: 0 <= qty_reserved <= qty_on_hand.';
comment on column public.racks.qr_token is 'Random token for the rack QR label; QR payload is ARR-RACK:<qr_token> (SPEC section 10). Rotate by updating this column, never the rack id.';
comment on column public.racks.fill_level is 'Eye-ball fullness 0-4 = Empty, Low, Half, High, Full. No capacity numbers (SPEC section 10).';
comment on column public.racks.fill_updated_at is 'When the fill level was last set (picker confirm or Manager/Admin edit).';
comment on column public.racks.fill_updated_by is 'Who last set the fill level.';
comment on column public.skus.image_path is 'Storage object path in the sku-photos bucket (SPEC section 14).';
comment on column public.movements.sheet_id is 'Sheet whose line confirm wrote this movement; null for pre-sheet history (SPEC section 7).';
comment on column public.movements.sheet_line_id is 'Line whose confirm wrote this movement; null for pre-sheet history (SPEC section 7).';

-- ---- 3. Foreign keys onto movements ----

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'movements_sheet_fk') then
    alter table public.movements
      add constraint movements_sheet_fk foreign key (sheet_id) references public.sheets (id);
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'movements_sheet_line_fk') then
    alter table public.movements
      add constraint movements_sheet_line_fk foreign key (sheet_line_id) references public.sheet_lines (id);
  end if;
end $$;

-- ---- 4. Indexes ----

create index if not exists sheets_godown_status_created_idx
  on public.sheets (godown_id, status, created_at desc);
create index if not exists sheets_assigned_active_idx
  on public.sheets (assigned_to)
  where status in ('assigned', 'in_progress');
create index if not exists sheet_lines_sheet_position_idx
  on public.sheet_lines (sheet_id, position);
create index if not exists sheet_lines_rack_status_idx
  on public.sheet_lines (rack_id, status);
create index if not exists sheet_lines_sku_status_idx
  on public.sheet_lines (sku_id, status);
create index if not exists sheet_issues_sheet_status_idx
  on public.sheet_issues (sheet_id, status);
create index if not exists sheet_events_sheet_created_idx
  on public.sheet_events (sheet_id, created_at);
create index if not exists catalog_requests_godown_status_created_idx
  on public.catalog_requests (godown_id, status, created_at desc);
create index if not exists notifications_user_created_idx
  on public.notifications (user_id, created_at desc);
create index if not exists notifications_user_unread_idx
  on public.notifications (user_id)
  where read_at is null;
create index if not exists device_tokens_user_idx
  on public.device_tokens (user_id);
create index if not exists movements_sheet_idx
  on public.movements (sheet_id);

-- ---- 5. Views ----

-- Available stock per rack/SKU (SPEC section 7).
create or replace view public.v_stock_available
with (security_invoker = true) as
select
  rs.godown_id,
  rs.rack_id,
  rs.sku_id,
  rs.qty_on_hand,
  rs.qty_reserved,
  (rs.qty_on_hand - rs.qty_reserved) as qty_available
from public.rack_stock rs;

-- Incoming units not yet shelved (SPEC section 7): pending lines on IN
-- sheets that are past draft but not finished.
create or replace view public.v_incoming
with (security_invoker = true) as
select
  s.godown_id,
  l.rack_id,
  l.sku_id,
  sum(l.qty_units)::integer as qty_incoming
from public.sheet_lines l
join public.sheets s on s.id = l.sheet_id
where s.type = 'in'
  and s.status in ('open', 'assigned', 'in_progress')
  and l.status = 'pending'
group by s.godown_id, l.rack_id, l.sku_id;

-- Every active pick_sheet holder with their active sheet, if any (SPEC section 4 step 5).
-- Deliberately stricter than has_perm(): the assignable-picker list is explicit ticks only.
create or replace view public.v_picker_status
with (security_invoker = true) as
select
  p.godown_id,
  p.id as user_id,
  p.full_name,
  s.id as active_sheet_id,
  s.number as active_sheet_number
from public.profiles p
left join public.sheets s
  on s.assigned_to = p.id
  and s.status in ('assigned', 'in_progress')
where p.active = true
  and p.role_template <> 'admin'
  and exists (
    select 1 from public.user_permissions up
    where up.user_id = p.id
      and up.permission = 'pick_sheet'
      and up.granted = true
  );

comment on view public.v_picker_status is 'Assignable pickers: active profiles with an explicit pick_sheet tick, never Admin. Deliberately stricter than has_perm(): the assignable-picker list is explicit ticks only.';

-- ---- 6. Helper functions ----

-- Monotonic sheet numbering per godown per type (SPEC section 3).
create or replace function public.next_sheet_number(
  p_godown uuid,
  p_type public.sheet_type
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  n integer;
begin
  insert into public.sheet_counters (godown_id, type, last_no)
  values (p_godown, p_type, 0)
  on conflict (godown_id, type) do nothing;

  select last_no + 1 into n
  from public.sheet_counters
  where godown_id = p_godown and type = p_type
  for update;

  update public.sheet_counters
  set last_no = n
  where godown_id = p_godown and type = p_type;

  if p_type = 'in' then
    return 'IN-' || lpad(n::text, 4, '0');
  else
    return 'OUT-' || lpad(n::text, 4, '0');
  end if;
end;
$$;

-- A picker is free when they hold no sheet in assigned/in_progress (SPEC section 4 step 5).
create or replace function public.is_picker_free(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select not exists (
    select 1 from public.sheets
    where assigned_to = p_user
      and status in ('assigned', 'in_progress')
  )
$$;

-- Single per-user notification insert; godown is taken from the recipient (SPEC section 11).
create or replace function public.notify_user(
  p_user uuid,
  p_kind public.notification_kind,
  p_title text,
  p_body text,
  p_sheet uuid,
  p_line uuid,
  p_issue uuid,
  p_request uuid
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
    raise exception 'Unknown user';
  end if;

  insert into public.notifications (
    godown_id, user_id, kind, title, body,
    sheet_id, line_id, issue_id, request_id
  ) values (
    v_godown, p_user, p_kind,
    coalesce(p_title, ''), coalesce(p_body, ''),
    p_sheet, p_line, p_issue, p_request
  ) returning id into v_id;

  return v_id;
end;
$$;

-- Fan-out to every active holder of a permission in a godown; admins count
-- as holding every permission (SPEC section 11).
create or replace function public.notify_perm_holders(
  p_godown uuid,
  p_perm public.permission_key,
  p_kind public.notification_kind,
  p_title text,
  p_body text,
  p_sheet uuid,
  p_line uuid,
  p_issue uuid,
  p_request uuid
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
    perform public.notify_user(r.id, p_kind, p_title, p_body, p_sheet, p_line, p_issue, p_request);
    n := n + 1;
  end loop;
  return n;
end;
$$;

-- Append to the sheet event log (SPEC section 3).
create or replace function public.log_sheet_event(
  p_sheet uuid,
  p_line uuid,
  p_actor uuid,
  p_kind public.sheet_event_kind,
  p_payload jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_godown uuid;
begin
  select godown_id into v_godown
  from public.sheets
  where id = p_sheet;

  if v_godown is null then
    raise exception 'Unknown sheet';
  end if;

  insert into public.sheet_events (godown_id, sheet_id, line_id, actor_id, kind, payload)
  values (v_godown, p_sheet, p_line, p_actor, p_kind, coalesce(p_payload, '{}'::jsonb));
end;
$$;

-- Full role/permission matrix (SPEC section 2). Manager is Floor Manager plus
-- management: every key except manage_permissions AND pick_sheet, so managers
-- and admins never appear in the assignable-picker list unless Admin ticks
-- pick_sheet on them explicitly. Legacy supervisor/floor/custom cases are
-- kept exactly as they were in 001.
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
      'resolve_issue', 'request_catalog', 'find_stock'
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

-- ---- 7. Triggers ----

create or replace function public.touch_sheet_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists sheets_touch on public.sheets;
create trigger sheets_touch
before update on public.sheets
for each row execute function public.touch_sheet_updated_at();

create or replace function public.touch_device_token_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists device_tokens_touch on public.device_tokens;
create trigger device_tokens_touch
before update on public.device_tokens
for each row execute function public.touch_device_token_updated_at();

-- Sheets, lines, issues, events and requests are permanent records (SPEC section 1).
create or replace function public.forbid_sheet_delete()
returns trigger
language plpgsql
as $$
begin
  raise exception '% rows are never deleted', TG_TABLE_NAME;
  return null;
end;
$$;

drop trigger if exists sheets_no_delete on public.sheets;
create trigger sheets_no_delete
before delete on public.sheets
for each row execute function public.forbid_sheet_delete();

drop trigger if exists sheet_lines_no_delete on public.sheet_lines;
create trigger sheet_lines_no_delete
before delete on public.sheet_lines
for each row execute function public.forbid_sheet_delete();

drop trigger if exists sheet_issues_no_delete on public.sheet_issues;
create trigger sheet_issues_no_delete
before delete on public.sheet_issues
for each row execute function public.forbid_sheet_delete();

drop trigger if exists sheet_events_no_delete on public.sheet_events;
create trigger sheet_events_no_delete
before delete on public.sheet_events
for each row execute function public.forbid_sheet_delete();

drop trigger if exists catalog_requests_no_delete on public.catalog_requests;
create trigger catalog_requests_no_delete
before delete on public.catalog_requests
for each row execute function public.forbid_sheet_delete();

-- Confirmed lines are immutable (movement already written).
create or replace function public.lock_done_sheet_line()
returns trigger
language plpgsql
as $$
begin
  if old.status = 'done'
     and (new.sku_id is distinct from old.sku_id
       or new.rack_id is distinct from old.rack_id
       or new.qty_units is distinct from old.qty_units
       or new.picked_qty is distinct from old.picked_qty
       or new.movement_id is distinct from old.movement_id)
  then
    raise exception 'Confirmed lines are immutable';
  end if;
  return new;
end;
$$;

drop trigger if exists sheet_lines_lock_done on public.sheet_lines;
create trigger sheet_lines_lock_done
before update on public.sheet_lines
for each row execute function public.lock_done_sheet_line();

-- Notifications are read via read_at only.
create or replace function public.lock_notification_row()
returns trigger
language plpgsql
as $$
begin
  if new.id is distinct from old.id
     or new.godown_id is distinct from old.godown_id
     or new.user_id is distinct from old.user_id
     or new.kind is distinct from old.kind
     or new.title is distinct from old.title
     or new.body is distinct from old.body
     or new.sheet_id is distinct from old.sheet_id
     or new.line_id is distinct from old.line_id
     or new.issue_id is distinct from old.issue_id
     or new.request_id is distinct from old.request_id
     or new.created_at is distinct from old.created_at
  then
    raise exception 'Notifications are read-only except read_at';
  end if;
  return new;
end;
$$;

drop trigger if exists notifications_read_only on public.notifications;
create trigger notifications_read_only
before update on public.notifications
for each row execute function public.lock_notification_row();

-- ---- 8. RLS ----

-- Who sees the whole board: creators/assigners/receivers/resolvers/approvers/admins.
create or replace function public.can_see_all_sheets()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.has_perm('create_sheet')
      or public.has_perm('assign_sheet')
      or public.has_perm('confirm_receipt')
      or public.has_perm('resolve_issue')
      or public.has_perm('approve_catalog')
      or public.has_perm('manage_users')
$$;

alter table public.sheet_counters enable row level security;
alter table public.sheets enable row level security;
alter table public.sheet_lines enable row level security;
alter table public.sheet_issues enable row level security;
alter table public.sheet_events enable row level security;
alter table public.catalog_requests enable row level security;
alter table public.notifications enable row level security;
alter table public.device_tokens enable row level security;

-- sheet_counters: RLS enabled, no policies (only the RPCs touch it).

drop policy if exists sheets_select on public.sheets;
create policy sheets_select on public.sheets
  for select using (
    godown_id = public.current_godown_id()
    and (public.can_see_all_sheets() or assigned_to = auth.uid())
    and (
      status <> 'draft'
      or created_by = auth.uid()
      or public.has_perm('manage_users')
      or public.has_perm('approve_catalog')
    )
  );

drop policy if exists sheet_lines_select on public.sheet_lines;
create policy sheet_lines_select on public.sheet_lines
  for select using (
    exists (
      select 1 from public.sheets s
      where s.id = sheet_lines.sheet_id
        and s.godown_id = public.current_godown_id()
        and (public.can_see_all_sheets() or s.assigned_to = auth.uid())
        and (
          s.status <> 'draft'
          or s.created_by = auth.uid()
          or public.has_perm('manage_users')
          or public.has_perm('approve_catalog')
        )
    )
  );

drop policy if exists sheet_issues_select on public.sheet_issues;
create policy sheet_issues_select on public.sheet_issues
  for select using (
    exists (
      select 1 from public.sheets s
      where s.id = sheet_issues.sheet_id
        and s.godown_id = public.current_godown_id()
        and (public.can_see_all_sheets() or s.assigned_to = auth.uid())
        and (
          s.status <> 'draft'
          or s.created_by = auth.uid()
          or public.has_perm('manage_users')
          or public.has_perm('approve_catalog')
        )
    )
  );

drop policy if exists sheet_events_select on public.sheet_events;
create policy sheet_events_select on public.sheet_events
  for select using (
    exists (
      select 1 from public.sheets s
      where s.id = sheet_events.sheet_id
        and s.godown_id = public.current_godown_id()
        and (public.can_see_all_sheets() or s.assigned_to = auth.uid())
        and (
          s.status <> 'draft'
          or s.created_by = auth.uid()
          or public.has_perm('manage_users')
          or public.has_perm('approve_catalog')
        )
    )
  );

drop policy if exists catalog_requests_select on public.catalog_requests;
create policy catalog_requests_select on public.catalog_requests
  for select using (
    godown_id = public.current_godown_id()
    and (
      public.has_perm('approve_catalog')
      or requested_by = auth.uid()
    )
  );

drop policy if exists notifications_select on public.notifications;
create policy notifications_select on public.notifications
  for select using (user_id = auth.uid());

drop policy if exists notifications_update_read on public.notifications;
create policy notifications_update_read on public.notifications
  for update using (user_id = auth.uid());

drop policy if exists device_tokens_select on public.device_tokens;
create policy device_tokens_select on public.device_tokens
  for select using (user_id = auth.uid());

drop policy if exists device_tokens_insert on public.device_tokens;
create policy device_tokens_insert on public.device_tokens
  for insert with check (user_id = auth.uid());

drop policy if exists device_tokens_update on public.device_tokens;
create policy device_tokens_update on public.device_tokens
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists device_tokens_delete on public.device_tokens;
create policy device_tokens_delete on public.device_tokens
  for delete using (user_id = auth.uid());

-- No insert/update/delete policies on sheets, sheet_lines, sheet_issues,
-- sheet_events, catalog_requests: writes happen only through security
-- definer RPCs (Prompt 2).

-- ---- 9. Storage ----

insert into storage.buckets (id, name, public)
values ('sku-photos', 'sku-photos', true),
       ('voice-notes', 'voice-notes', false)
on conflict (id) do nothing;

-- sku-photos: public read via the bucket flag; writes need catalog rights.
drop policy if exists "sku-photos insert" on storage.objects;
create policy "sku-photos insert" on storage.objects
  for insert with check (
    bucket_id = 'sku-photos'
    and (storage.foldername(name))[1] = public.current_godown_id()::text
    and (public.has_perm('create_sku') or public.has_perm('edit_sku') or public.has_perm('approve_catalog'))
  );

drop policy if exists "sku-photos update" on storage.objects;
create policy "sku-photos update" on storage.objects
  for update using (
    bucket_id = 'sku-photos'
    and (storage.foldername(name))[1] = public.current_godown_id()::text
    and (public.has_perm('create_sku') or public.has_perm('edit_sku') or public.has_perm('approve_catalog'))
  );

drop policy if exists "sku-photos delete" on storage.objects;
create policy "sku-photos delete" on storage.objects
  for delete using (
    bucket_id = 'sku-photos'
    and (storage.foldername(name))[1] = public.current_godown_id()::text
    and (public.has_perm('create_sku') or public.has_perm('edit_sku') or public.has_perm('approve_catalog'))
  );

-- voice-notes: private; pickers write, resolvers and the uploader read.
drop policy if exists "voice-notes insert" on storage.objects;
create policy "voice-notes insert" on storage.objects
  for insert with check (
    bucket_id = 'voice-notes'
    and (storage.foldername(name))[1] = public.current_godown_id()::text
    and public.has_perm('pick_sheet')
  );

drop policy if exists "voice-notes select" on storage.objects;
create policy "voice-notes select" on storage.objects
  for select using (
    bucket_id = 'voice-notes'
    and (storage.foldername(name))[1] = public.current_godown_id()::text
    and (public.has_perm('resolve_issue') or owner = auth.uid())
  );

-- ---- 10. Data migration for existing users ----

update public.profiles set role_template = 'manager' where role_template = 'supervisor';
update public.profiles set role_template = 'floor_manager' where role_template = 'floor';

-- Grant the seven new keys from each user's (possibly migrated) template.
-- Existing ticks are untouched (on conflict do nothing).
insert into public.user_permissions (user_id, permission, granted)
select
  p.id,
  k.permission,
  (k.permission = any (public.template_permissions(p.role_template)))
from public.profiles p
cross join (
  values
    ('create_sheet'::public.permission_key),
    ('assign_sheet'::public.permission_key),
    ('pick_sheet'::public.permission_key),
    ('confirm_receipt'::public.permission_key),
    ('approve_catalog'::public.permission_key),
    ('resolve_issue'::public.permission_key),
    ('request_catalog'::public.permission_key)
) as k (permission)
on conflict (user_id, permission) do nothing;

-- ---- 11. Grants ----

grant select on public.sheets to authenticated;
grant select on public.sheet_lines to authenticated;
grant select on public.sheet_issues to authenticated;
grant select on public.sheet_events to authenticated;
grant select on public.catalog_requests to authenticated;
grant select on public.notifications to authenticated;
grant select on public.device_tokens to authenticated;
grant select on public.v_stock_available to authenticated;
grant select on public.v_incoming to authenticated;
grant select on public.v_picker_status to authenticated;

grant update (read_at) on public.notifications to authenticated;

grant insert, update, delete on public.device_tokens to authenticated;

revoke all on function public.next_sheet_number(uuid, public.sheet_type) from public, authenticated;
revoke all on function public.is_picker_free(uuid) from public, authenticated;
revoke all on function public.notify_user(uuid, public.notification_kind, text, text, uuid, uuid, uuid, uuid) from public, authenticated;
revoke all on function public.notify_perm_holders(uuid, public.permission_key, public.notification_kind, text, text, uuid, uuid, uuid, uuid) from public, authenticated;
revoke all on function public.log_sheet_event(uuid, uuid, uuid, public.sheet_event_kind, jsonb) from public, authenticated;

notify pgrst, 'reload schema';
