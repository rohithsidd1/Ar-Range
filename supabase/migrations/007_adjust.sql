-- InWhen migration 007 — manager stock correction (adjust_stock).
-- Run AFTER 006 succeeded. Additive and idempotent: create or replace only.

create or replace function public.adjust_stock(
  p_rack uuid,
  p_sku uuid,
  p_new_qty integer,
  p_reason text
)
returns public.movements
language plpgsql
security definer
set search_path = public
as $$
declare
  me public.profiles;
  v_rack public.racks;
  v_sku public.skus;
  v_before integer;
  v_reserved integer;
  v_delta integer;
  v_after integer;
  v_reason text;
  v_move public.movements;
begin
  me := public.current_profile();
  if me is null or not me.active then
    raise exception 'Not signed in';
  end if;
  if not public.has_perm('undo_any') then
    raise exception 'Missing undo_any';
  end if;

  select * into v_rack from public.racks
    where id = p_rack and godown_id = me.godown_id and archived_at is null;
  if v_rack.id is null then
    raise exception 'Unknown rack';
  end if;

  select * into v_sku from public.skus
    where id = p_sku and godown_id = me.godown_id;
  if v_sku.id is null then
    raise exception 'Unknown item';
  end if;

  if p_new_qty is null or p_new_qty < 0 then
    raise exception 'Count cannot be negative';
  end if;

  v_reason := trim(coalesce(p_reason, ''));
  if char_length(v_reason) < 3 then
    raise exception 'Reason is required';
  end if;

  insert into public.rack_stock (godown_id, rack_id, sku_id, qty_on_hand)
  values (me.godown_id, v_rack.id, v_sku.id, 0)
  on conflict (rack_id, sku_id) do nothing;

  select qty_on_hand, qty_reserved into v_before, v_reserved
  from public.rack_stock
  where rack_id = v_rack.id and sku_id = v_sku.id
  for update;

  if p_new_qty < v_reserved then
    raise exception 'Cannot go below % reserved units on %', v_reserved, v_rack.code;
  end if;
  if p_new_qty = v_before then
    raise exception 'Nothing to change';
  end if;

  v_after := p_new_qty;
  v_delta := abs(v_after - v_before);

  update public.rack_stock
    set qty_on_hand = v_after
    where rack_id = v_rack.id and sku_id = v_sku.id;

  insert into public.movements (
    godown_id, rack_id, sku_id, barcode, sku_name, rack_code, actor_name,
    type, qty, qty_before, qty_after, pack_mode, actor_id, session_id,
    sheet_id, sheet_line_id, note
  ) values (
    me.godown_id, v_rack.id, v_sku.id,
    v_sku.barcode, v_sku.name, v_rack.code, me.full_name,
    'adjust', v_delta, v_before, v_after, false, me.id, null,
    null, null,
    'Adjust: ' || v_reason
  ) returning * into v_move;

  update public.profiles set last_seen_at = now() where id = me.id;

  return v_move;
end;
$$;

grant execute on function public.adjust_stock(uuid, uuid, integer, text) to authenticated;

notify pgrst, 'reload schema';
