-- AR Range migration 008 — privacy RLS + names view.
-- Run AFTER 007 succeeded. Additive and idempotent: drop policy if exists then create.

-- profiles: full-row select for staff roles, own-row for everyone else.
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select using (
    godown_id = public.current_godown_id()
    and (
      id = auth.uid()
      or public.has_perm('manage_users')
      or public.has_perm('manage_permissions')
      or public.has_perm('assign_sheet')
      or public.has_perm('resolve_issue')
      or public.has_perm('approve_catalog')
      or public.has_perm('confirm_receipt')
    )
  );

-- Names list every role needs (owner-run, godown-filtered).
create or replace view public.v_people as
  select id, full_name, role_template, active, godown_id
  from public.profiles
  where godown_id = public.current_godown_id();
alter view public.v_people set (security_invoker = false);
grant select on public.v_people to authenticated;

-- user_permissions: own rows, or manage_users / manage_permissions holders.
drop policy if exists perms_select on public.user_permissions;
create policy perms_select on public.user_permissions
  for select using (
    user_id = auth.uid()
    or public.has_perm('manage_users')
    or public.has_perm('manage_permissions')
  );

-- rack_stock: extend select with create_sheet so a custom user with only
-- create_sheet sees available stock (godown-scoped on both branches).
drop policy if exists stock_select on public.rack_stock;
create policy stock_select on public.rack_stock
  for select using (
    godown_id = public.current_godown_id()
    or (
      public.has_perm('create_sheet')
      and godown_id = public.current_godown_id()
    )
  );

notify pgrst, 'reload schema';
