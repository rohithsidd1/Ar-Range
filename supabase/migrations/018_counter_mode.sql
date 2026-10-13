-- InWhen migration 018 — counter mode: add pick_sheet to floor_manager so
-- counter managers can self-assign and confirm their own OUT lines.
-- Run AFTER 017. Idempotent + additive. Safe to re-run.
--
-- The counter flow requires the FM to:
--   1. self-assign the OUT sheet (assign_sheet — already in template)
--   2. run the pick sandwich (pick_sheet — added here)
--   3. confirm receipt (confirm_receipt — already in template)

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
      'resolve_issue', 'request_catalog', 'find_stock', 'request_rack',
      'pick_sheet', 'stock_out'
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

-- Backfill existing floor_managers with the new pick_sheet + stock_out perms
-- without requiring a role re-apply. Idempotent: inserts on conflict do nothing.
insert into public.user_permissions (user_id, permission, granted, updated_by)
select
  p.id,
  k.permission,
  true,
  p.id
from public.profiles p
cross join (
  values
    ('pick_sheet'::public.permission_key),
    ('stock_out'::public.permission_key)
) as k (permission)
where p.role_template = 'floor_manager'
  and p.active = true
on conflict (user_id, permission) do update
  set granted = excluded.granted,
      updated_at = now(),
      updated_by = excluded.updated_by;

grant execute on function public.template_permissions(public.role_template) to authenticated;

notify pgrst, 'reload schema';