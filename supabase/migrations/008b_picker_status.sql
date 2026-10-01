-- Run AFTER 008.
-- 008b: v_picker_status must not depend on the caller's permission reads.
drop view if exists public.v_picker_status;
create view public.v_picker_status as
  select p.godown_id, p.id as user_id, p.full_name,
         s.id as active_sheet_id, s.number as active_sheet_number
  from public.profiles p
  left join public.sheets s
    on s.assigned_to = p.id and s.status in ('assigned','in_progress')
  where p.active = true
    and p.godown_id = public.current_godown_id()
    and p.role_template <> 'admin'
    and exists (select 1 from public.user_permissions up
                where up.user_id = p.id and up.permission = 'pick_sheet' and up.granted = true);
alter view public.v_picker_status set (security_invoker = false);
grant select on public.v_picker_status to authenticated;
notify pgrst, 'reload schema';