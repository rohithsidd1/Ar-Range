-- InWhen migration 016a — backlog claim enums.
-- Run FIRST, alone. Wait for success, then run 016_backlog_claim: a value
-- added here cannot be used in the same transaction that adds it.

-- Timeline kind for the picker's "kept at the desk" claim.
alter type public.sheet_event_kind add value if not exists 'backlog_kept_at_desk';
