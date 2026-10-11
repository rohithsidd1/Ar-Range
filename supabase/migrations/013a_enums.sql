-- InWhen migration 013a — backlog enums (p4).
-- Run FIRST, alone. Wait for success, then run 013_backlog: a value added
-- here cannot be used in the same transaction that adds it.

-- A line the FM pulled off the shelf: the picker brings it to the desk
-- instead of shelving it (SPEC section 6, section 21).
alter type public.line_status add value if not exists 'backlogged';

-- The fifth issue resolution: the line becomes a backlog item at the desk.
alter type public.issue_resolution add value if not exists 'to_backlog';

-- Backlog movements never touch a rack: rack_id is null and rack_code is
-- the literal 'DESK' (SPEC section 21).
alter type public.move_type add value if not exists 'backlog_in';
alter type public.move_type add value if not exists 'backlog_out';

-- Backlog notification kinds.
alter type public.notification_kind add value if not exists 'line_backlogged';
alter type public.notification_kind add value if not exists 'backlog_received';
alter type public.notification_kind add value if not exists 'backlog_reissued';

-- Backlog sheet-event kinds.
alter type public.sheet_event_kind add value if not exists 'line_backlogged';
alter type public.sheet_event_kind add value if not exists 'backlog_received';
alter type public.sheet_event_kind add value if not exists 'line_from_backlog';

-- Backlog item lifecycle (SPEC section 21).
do $$ begin
  if not exists (select 1 from pg_type where typname = 'backlog_status') then
    create type public.backlog_status as enum (
      'awaiting_desk', 'held', 'reissued', 'written_off'
    );
  end if;
end $$;
