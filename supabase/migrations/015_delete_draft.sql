-- InWhen migration 015 — delete own drafts.
-- Run AFTER 014. Draft sheets (never opened) can be removed by their
-- creator, rows and all. Anything past draft keeps using cancel_sheet:
-- stock may have moved, so the audit trail stays. Fully idempotent.

create or replace function public.delete_draft(
  p_sheet uuid
)
returns void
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
  if not public.has_perm('create_sheet') then
    raise exception using message = 'MISSING_PERM',
      detail = jsonb_build_object('perm', 'create_sheet')::text, errcode = 'P0001';
  end if;

  select * into v_sheet from public.sheets where id = p_sheet for update;
  if v_sheet.id is null or v_sheet.godown_id <> me.godown_id then
    raise exception using message = 'UNKNOWN_SHEET', detail = '{}', errcode = 'P0001';
  end if;
  if v_sheet.status <> 'draft' then
    raise exception using message = 'NOT_DRAFT', detail = '{}', errcode = 'P0001';
  end if;
  if v_sheet.created_by <> me.id then
    raise exception using message = 'NOT_YOUR_SHEET', detail = '{}', errcode = 'P0001';
  end if;
  if exists (select 1 from public.movements where sheet_id = p_sheet) then
    raise exception using message = 'NOT_DRAFT', detail = '{}', errcode = 'P0001';
  end if;
  if exists (select 1 from public.rack_requests where sheet_id = p_sheet) then
    raise exception using message = 'NOT_DRAFT', detail = '{}', errcode = 'P0001';
  end if;

  -- Draft children are append-only for everyone else: the no-delete
  -- triggers would refuse every row below. The deleter lifts the four that
  -- guard the deleted tables for the duration of this call only, and the
  -- exception arm puts them back before any error leaves.
  alter table public.sheet_lines disable trigger sheet_lines_no_delete;
  alter table public.sheet_issues disable trigger sheet_issues_no_delete;
  alter table public.sheet_events disable trigger sheet_events_no_delete;
  alter table public.sheets disable trigger sheets_no_delete;
  begin
    delete from public.notifications
    where sheet_id = p_sheet
       or line_id in (select id from public.sheet_lines where sheet_id = p_sheet)
       or issue_id in (select id from public.sheet_issues where sheet_id = p_sheet);
    delete from public.sku_rack_overrides where sheet_id = p_sheet;
    -- Events point at lines AND sheets, issues point at lines: both go
    -- before lines, everything before the sheet itself.
    delete from public.sheet_events where sheet_id = p_sheet;
    delete from public.sheet_issues where sheet_id = p_sheet;
    delete from public.sheet_lines where sheet_id = p_sheet;
    delete from public.sheets where id = p_sheet;
  exception when others then
    alter table public.sheet_lines enable trigger sheet_lines_no_delete;
    alter table public.sheet_issues enable trigger sheet_issues_no_delete;
    alter table public.sheet_events enable trigger sheet_events_no_delete;
    alter table public.sheets enable trigger sheets_no_delete;
    raise;
  end;
  alter table public.sheet_lines enable trigger sheet_lines_no_delete;
  alter table public.sheet_issues enable trigger sheet_issues_no_delete;
  alter table public.sheet_events enable trigger sheet_events_no_delete;
  alter table public.sheets enable trigger sheets_no_delete;
end;
$$;

revoke all on function public.delete_draft(uuid) from public, anon;
grant execute on function public.delete_draft(uuid) to authenticated;

notify pgrst, 'reload schema';
