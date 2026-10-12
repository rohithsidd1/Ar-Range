-- InWhen migration 012a — p3 rack enums.
-- Run FIRST, alone. Wait for success, then run 012_sku_racks.sql: a value
-- added here cannot be used in the same transaction that adds it.

-- Picker request / manager allocate permissions (p3 rack flow).
alter type public.permission_key add value if not exists 'request_rack';
alter type public.permission_key add value if not exists 'allocate_rack';

-- Rack request scope: a one-time allocation or a permanent rack assignment.
do $$ begin
  if not exists (select 1 from pg_type where typname = 'rack_request_scope') then
    create type public.rack_request_scope as enum ('one_time', 'permanent');
  end if;
end $$;

-- Rack request notification kinds.
alter type public.notification_kind add value if not exists 'rack_request';
alter type public.notification_kind add value if not exists 'rack_request_approved';
alter type public.notification_kind add value if not exists 'rack_request_rejected';

-- Rack override usage sheet event.
alter type public.sheet_event_kind add value if not exists 'rack_override_used';
