-- AR Range sheets migration — enums.
-- Run FIRST, alone. Wait for success, then run 005.

-- New permission keys (SPEC section 2).
alter type public.permission_key add value if not exists 'create_sheet';
alter type public.permission_key add value if not exists 'assign_sheet';
alter type public.permission_key add value if not exists 'pick_sheet';
alter type public.permission_key add value if not exists 'confirm_receipt';
alter type public.permission_key add value if not exists 'approve_catalog';
alter type public.permission_key add value if not exists 'resolve_issue';
alter type public.permission_key add value if not exists 'request_catalog';

-- New role templates (SPEC section 2).
alter type public.role_template add value if not exists 'manager';
alter type public.role_template add value if not exists 'floor_manager';
alter type public.role_template add value if not exists 'picker';

-- Sheet enums (SPEC sections 3 and 6). Each wrapped so re-running is harmless.
do $$ begin
  if not exists (select 1 from pg_type where typname = 'sheet_type') then
    create type public.sheet_type as enum ('in', 'out');
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_type where typname = 'sheet_status') then
    create type public.sheet_status as enum ('draft', 'open', 'assigned', 'in_progress', 'picked', 'completed', 'cancelled');
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_type where typname = 'line_status') then
    create type public.line_status as enum ('pending', 'done', 'escalated', 'cancelled');
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_type where typname = 'issue_kind') then
    create type public.issue_kind as enum ('rack_full', 'short_stock', 'wrong_item', 'damaged', 'other');
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_type where typname = 'issue_status') then
    create type public.issue_status as enum ('open', 'resolved');
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_type where typname = 'issue_resolution') then
    create type public.issue_resolution as enum ('accepted_count', 'rack_changed', 'sent_back', 'dismissed');
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_type where typname = 'request_status') then
    create type public.request_status as enum ('pending', 'approved', 'rejected');
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_type where typname = 'notification_kind') then
    create type public.notification_kind as enum ('sheet_assigned', 'sheet_reassigned', 'sheet_cancelled', 'sheet_completed', 'sheet_picked', 'line_escalated', 'issue_resolved', 'catalog_request', 'catalog_approved', 'catalog_rejected');
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_type where typname = 'sheet_event_kind') then
    create type public.sheet_event_kind as enum ('created', 'line_added', 'line_removed', 'opened', 'assigned', 'reassigned', 'line_confirmed', 'line_escalated', 'issue_resolved', 'line_cancelled', 'picked', 'completed', 'cancelled');
  end if;
end $$;
