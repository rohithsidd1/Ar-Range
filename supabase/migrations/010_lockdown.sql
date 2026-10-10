-- InWhen migration 010 — lockdown: close privilege escalation, stale RPC
-- grants and the device-token claim; require the scanned rack token.
-- Run AFTER 009 succeeded. Idempotent: revoke/drop-if-exists/create-or-replace only.

-- ---- 1. seed_permissions is internal (called by create_staff/apply_role_template) ----

revoke all on function public.seed_permissions(uuid, public.role_template, uuid) from public, anon, authenticated;

-- ---- 2. pre-sheet stock movers stay defined but unreachable directly ----

revoke all on function public.apply_movement(uuid, uuid, uuid, public.move_type, integer, boolean, boolean) from public, anon, authenticated;
revoke all on function public.start_scan_session(public.session_type, uuid) from public, anon, authenticated;

-- ---- 3. notification purge is server/cron only ----

revoke all on function public.purge_old_notifications() from public, anon, authenticated;

-- ---- 4. apply_role_template: no self-change, admin gating, last-admin guard ----

create or replace function public.apply_role_template(
  p_user uuid,
  p_template public.role_template
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me public.profiles;
  target public.profiles;
begin
  me := public.current_profile();
  if not public.has_perm('manage_users') then
    raise exception 'Missing manage_users';
  end if;
  select * into target from public.profiles where id = p_user;
  if p_user = me.id then
    raise exception 'You cannot change your own role';
  end if;
  if p_template = 'admin' and me.role_template <> 'admin' then
    raise exception 'Only an admin can make an admin';
  end if;
  if target.role_template = 'admin' and me.role_template <> 'admin' then
    raise exception 'Only an admin can change an admin';
  end if;
  if target.godown_id <> me.godown_id then
    raise exception 'Wrong godown';
  end if;
  if target.role_template = 'admin' and p_template <> 'admin' then
    perform 1 from public.profiles
      where godown_id = target.godown_id
        and role_template = 'admin'
        and active = true
        and id <> p_user;
    if not found then
      raise exception 'Cannot demote the last admin';
    end if;
  end if;

  update public.profiles
    set role_template = p_template
    where id = p_user;

  if p_template = 'admin' or public.has_perm('manage_permissions') then
    perform public.seed_permissions(p_user, p_template, me.id);
  end if;
end;
$$;

-- ---- 5. limit_self_profile_update: nobody changes their own role/active directly ----

create or replace function public.limit_self_profile_update()
returns trigger
language plpgsql
as $$
begin
  if auth.uid() = new.id
     and (new.role_template is distinct from old.role_template
       or new.active is distinct from old.active)
  then
    raise exception 'You cannot change your own role';
  end if;
  if auth.uid() = new.id
     and not coalesce((
       select granted from public.user_permissions
       where user_id = auth.uid() and permission = 'manage_users'
     ), false)
  then
    if new.org_id is distinct from old.org_id
       or new.godown_id is distinct from old.godown_id
       or new.full_name is distinct from old.full_name
       or new.email is distinct from old.email
       or new.role_template is distinct from old.role_template
       or new.active is distinct from old.active
    then
      raise exception 'Cannot edit this profile';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_self_limit on public.profiles;
create trigger profiles_self_limit
before update on public.profiles
for each row execute function public.limit_self_profile_update();

-- ---- 6. profiles_update_admin: non-admins touch neither admin rows nor the admin template ----

drop policy if exists profiles_update_admin on public.profiles;
create policy profiles_update_admin on public.profiles
  for update using (
    godown_id = public.current_godown_id()
    and public.has_perm('manage_users')
    and ((public.current_profile()).role_template = 'admin' or role_template <> 'admin')
  )
  with check (
    godown_id = public.current_godown_id()
    and ((public.current_profile()).role_template = 'admin' or role_template <> 'admin')
  );

-- ---- 7. register_device_token: a token stays with the user who holds it ----

create or replace function public.register_device_token(
  p_token text,
  p_platform text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me public.profiles;
  v_token text;
  v_owner uuid;
begin
  me := public.current_profile();
  if me is null or not me.active then
    raise exception 'Not signed in';
  end if;
  if nullif(trim(coalesce(p_token, '')), '') is null then
    raise exception 'Token is required';
  end if;
  if p_platform is null or p_platform not in ('android', 'ios') then
    raise exception 'Platform must be android or ios';
  end if;
  v_token := trim(p_token);

  select user_id into v_owner
  from public.device_tokens
  where token = v_token;
  if v_owner is not null and v_owner <> me.id then
    raise exception 'Token belongs to another user';
  end if;

  insert into public.device_tokens (token, godown_id, user_id, platform, updated_at)
  values (v_token, me.godown_id, me.id, p_platform, now())
  on conflict (token) do update
    set godown_id = excluded.godown_id,
        user_id = excluded.user_id,
        platform = excluded.platform,
        updated_at = now();

  delete from public.device_tokens
  where user_id = me.id
    and platform = p_platform
    and token <> v_token
    and updated_at < now() - interval '30 days';
end;
$$;

-- ---- 8. default-deny on future functions, explicit grants for the calls the app makes ----

alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

grant execute on function public.create_sheet(public.sheet_type, text) to authenticated;
grant execute on function public.add_sheet_line(uuid, uuid, uuid, integer, boolean, integer, integer) to authenticated;
grant execute on function public.remove_sheet_line(uuid) to authenticated;
grant execute on function public.open_sheet(uuid) to authenticated;
grant execute on function public.assign_sheet(uuid, uuid) to authenticated;
grant execute on function public.reassign_sheet(uuid, uuid) to authenticated;
grant execute on function public.unassign_sheet(uuid) to authenticated;
grant execute on function public.cancel_sheet(uuid, text) to authenticated;
grant execute on function public.confirm_receipt(uuid) to authenticated;
grant execute on function public.confirm_line(uuid, uuid, integer, smallint, text) to authenticated;
grant execute on function public.raise_issue(uuid, public.issue_kind, text, text, integer) to authenticated;
grant execute on function public.resolve_issue(uuid, public.issue_resolution, uuid, text, smallint) to authenticated;
grant execute on function public.request_catalog_item(text, text, text, integer, text) to authenticated;
grant execute on function public.approve_catalog_request(uuid, text, text, integer) to authenticated;
grant execute on function public.reject_catalog_request(uuid, text) to authenticated;
grant execute on function public.set_rack_fill(uuid, smallint) to authenticated;
grant execute on function public.rotate_rack_qr(uuid) to authenticated;
grant execute on function public.adjust_stock(uuid, uuid, integer, text) to authenticated;
grant execute on function public.mark_notifications_read(bigint[]) to authenticated;
grant execute on function public.register_device_token(text, text) to authenticated;
grant execute on function public.unregister_device_token(text) to authenticated;
grant execute on function public.create_staff(text, text, text, public.role_template) to authenticated;
grant execute on function public.reset_staff_password(uuid, text) to authenticated;
grant execute on function public.archive_rack(uuid) to authenticated;
grant execute on function public.apply_role_template(uuid, public.role_template) to authenticated;
grant execute on function public.set_permission(uuid, public.permission_key, boolean) to authenticated;
grant execute on function public.current_profile() to authenticated;
grant execute on function public.current_godown_id() to authenticated;
grant execute on function public.has_perm(public.permission_key) to authenticated;
grant execute on function public.is_active_user() to authenticated;
grant execute on function public.can_see_all_sheets() to authenticated;
grant execute on function public.template_permissions(public.role_template) to authenticated;

-- ---- 9. reload ----

notify pgrst, 'reload schema';
