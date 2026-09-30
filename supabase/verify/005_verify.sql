-- AR Range sheets migration — read-only verification.
-- Paste after 005 and check each result against its EXPECTED comment.

-- (a) new enum values present.
-- EXPECTED: 7 rows for permission_key; 3 rows for role_template.
select e.enumlabel as permission_key
from pg_enum e
join pg_type t on t.oid = e.enumtypid
where t.typname = 'permission_key'
  and e.enumlabel in ('create_sheet', 'assign_sheet', 'pick_sheet', 'confirm_receipt', 'approve_catalog', 'resolve_issue', 'request_catalog')
order by 1;

select e.enumlabel as role_template
from pg_enum e
join pg_type t on t.oid = e.enumtypid
where t.typname = 'role_template'
  and e.enumlabel in ('manager', 'floor_manager', 'picker')
order by 1;

-- (b) every new table exists, with its row count.
-- EXPECTED: 8 rows, one per table; counts are 0 on a fresh project
-- (sheet_counters may hold rows once sheets are created).
select 'sheet_counters' as tbl, count(*) from public.sheet_counters
union all select 'sheets', count(*) from public.sheets
union all select 'sheet_lines', count(*) from public.sheet_lines
union all select 'sheet_issues', count(*) from public.sheet_issues
union all select 'sheet_events', count(*) from public.sheet_events
union all select 'catalog_requests', count(*) from public.catalog_requests
union all select 'notifications', count(*) from public.notifications
union all select 'device_tokens', count(*) from public.device_tokens
order by 1;

-- (c) additive columns landed on the old tables.
-- EXPECTED: 6 rows: racks/qr_token uuid, racks/fill_level smallint,
-- rack_stock/qty_reserved integer, skus/image_path text,
-- movements/sheet_id uuid, movements/sheet_line_id uuid.
select column_name, data_type
from information_schema.columns
where table_schema = 'public'
  and (
    (table_name = 'racks' and column_name in ('qr_token', 'fill_level'))
    or (table_name = 'rack_stock' and column_name = 'qty_reserved')
    or (table_name = 'skus' and column_name = 'image_path')
    or (table_name = 'movements' and column_name in ('sheet_id', 'sheet_line_id'))
  )
order by 1, 2;

-- (d) RLS policies on the new tables.
-- EXPECTED: select on sheets/sheet_lines/sheet_issues/sheet_events/
-- catalog_requests/notifications/device_tokens; update on notifications and
-- device_tokens; insert+delete on device_tokens; nothing else on the sheets
-- family (writes go through RPCs in Prompt 2).
select tablename, policyname
from pg_policies
where schemaname = 'public'
  and tablename in ('sheet_counters', 'sheets', 'sheet_lines', 'sheet_issues', 'sheet_events', 'catalog_requests', 'notifications', 'device_tokens')
order by 1, 2;

-- (e) storage buckets.
-- EXPECTED: sku-photos public=true, voice-notes public=false.
select id, public
from storage.buckets
where id in ('sku-photos', 'voice-notes')
order by 1;

-- (f) role templates after the legacy migration.
-- EXPECTED: no rows with supervisor or floor; pre-existing users moved to
-- manager / floor_manager; admin and custom unchanged.
select role_template, count(*)
from public.profiles
group by 1
order by 1;

-- (g) helper functions present.
-- EXPECTED: 7 rows: next_sheet_number, is_picker_free, notify_user,
-- notify_perm_holders, log_sheet_event, can_see_all_sheets, template_permissions.
select proname
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and proname in ('next_sheet_number', 'is_picker_free', 'notify_user', 'notify_perm_holders', 'log_sheet_event', 'can_see_all_sheets', 'template_permissions')
order by 1;

-- (h) manager template excludes manage_permissions and pick_sheet (18 keys).
-- EXPECTED: one row, manager_keys = 18, has_pick_sheet = false.
select array_length(public.template_permissions('manager'), 1) as manager_keys,
  ('pick_sheet' = any (public.template_permissions('manager'))) as has_pick_sheet;

-- (i) assignable-picker list is explicit ticks only, never admin/manager.
-- EXPECTED: every row has is_admin_or_manager = false. On a fresh project
-- this returns 0 rows.
select v.user_id, p.role_template, v.active_sheet_number,
  (p.role_template in ('admin', 'manager')) as is_admin_or_manager
from public.v_picker_status v
join public.profiles p on p.id = v.user_id
order by 1;
