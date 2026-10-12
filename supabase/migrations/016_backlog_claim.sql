-- InWhen migration 016 — backlog desk claim ("I kept it at the desk").
-- Run AFTER 016a succeeded (the timeline kind below cannot be added and
-- used in the same transaction). Safe to re-run (all guards are IF NOT
-- EXISTS style, functions are CREATE OR REPLACE).
--
-- The chain: manager resolves a problem To backlog -> item sits `awaiting_desk`
-- and the picker is told "Bring to desk" (013). The picker physically carries
-- the goods, taps "I kept it at the desk" -> claim_backlog_desk stamps
-- kept_by/kept_at and tells the managers. The manager at the desk still does
-- the real receipt (receive_backlog -> `held`); the claim is information, not
-- proof, so RECEIVED stays ungated by it.

-- ---- 1. claim columns ----
alter table public.backlog_items
  add column if not exists kept_by uuid references public.profiles (id);

alter table public.backlog_items
  add column if not exists kept_at timestamptz;

comment on column public.backlog_items.kept_by is 'Picker who tapped "kept at the desk". A claim, not proof: receive_backlog stays the real receipt.';
comment on column public.backlog_items.kept_at is 'When the picker claimed the goods are at the desk.';

-- ---- 2. v_backlog carries the claim name ----
create or replace view public.v_backlog
with (security_invoker = true) as
select
  b.*,
  b.qty_units
    - coalesce((
        select sum(l.qty_units) from public.sheet_lines l
        where l.backlog_item_id = b.id and l.status <> 'cancelled'
      ), 0)
    - coalesce((
        select sum(m.qty) from public.movements m
        where m.type = 'backlog_out'
          and m.sheet_line_id = b.source_line_id
          and m.sku_id = b.sku_id
          and m.note like 'Write-off:%'
      ), 0) as remaining,
  s.number as source_sheet_number,
  p.full_name as received_by_name,
  k.full_name as kept_by_name
from public.backlog_items b
join public.sheets s on s.id = b.source_sheet_id
left join public.profiles p on p.id = b.received_by
left join public.profiles k on k.id = b.kept_by;

grant select on public.v_backlog to authenticated;

-- ---- 3. claim_backlog_desk ----
create or replace function public.claim_backlog_desk(p_item uuid)
returns public.backlog_items
language plpgsql
security definer
set search_path = public
as $$
declare
  me public.profiles;
  v_item public.backlog_items;
  v_sheet public.sheets;
  v_line public.sheet_lines;
begin
  me := public.current_profile();
  if me is null or not me.active then
    raise exception using message = 'NOT_SIGNED_IN', detail = '{}', errcode = 'P0001';
  end if;
  if not public.has_perm('pick_sheet') then
    raise exception using message = 'MISSING_PERM',
      detail = jsonb_build_object('perm', 'pick_sheet')::text, errcode = 'P0001';
  end if;

  select * into v_item from public.backlog_items where id = p_item for update;
  if v_item.id is null or v_item.godown_id <> me.godown_id then
    raise exception using message = 'UNKNOWN_ITEM', detail = '{}', errcode = 'P0001';
  end if;
  if v_item.status <> 'awaiting_desk' then
    raise exception using message = 'BACKLOG_STATUS',
      detail = jsonb_build_object('status', v_item.status)::text, errcode = 'P0001';
  end if;

  select * into v_sheet from public.sheets where id = v_item.source_sheet_id;
  if v_sheet.id is null then
    raise exception using message = 'UNKNOWN_SHEET', detail = '{}', errcode = 'P0001';
  end if;
  select * into v_line from public.sheet_lines where id = v_item.source_line_id;

  update public.backlog_items
    set kept_by = me.id, kept_at = now()
    where id = v_item.id
    returning * into v_item;

  perform public.log_sheet_event(
    v_item.source_sheet_id, v_item.source_line_id, me.id, 'backlog_kept_at_desk',
    jsonb_build_object('item', v_item.sku_name, 'qty', v_item.qty_units,
      'backlog_item', v_item.id, 'number', v_sheet.number));

  if v_sheet.created_by <> me.id then
    perform public.notify_user(
      v_sheet.created_by, 'line_backlogged',
      'Kept at the desk: ' || v_item.sku_name,
      me.full_name || ' kept ' || v_item.qty_units || ' ' || v_item.sku_name || ' at the desk',
      v_sheet.id, v_line.id, null, null,
      jsonb_build_object('item', v_item.sku_name, 'qty', v_item.qty_units,
        'number', v_sheet.number));
  end if;
  perform public.notify_perm_holders(
    me.godown_id, 'resolve_issue', 'line_backlogged',
    'Kept at the desk: ' || v_item.sku_name,
    me.full_name || ' kept ' || v_item.qty_units || ' ' || v_item.sku_name || ' at the desk',
    v_sheet.id, v_line.id, null, null,
    jsonb_build_object('item', v_item.sku_name, 'qty', v_item.qty_units,
      'number', v_sheet.number));

  return v_item;
end;
$$;

grant execute on function public.claim_backlog_desk(uuid) to authenticated;
