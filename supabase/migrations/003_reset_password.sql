-- Run once after 002. Lets admin reset a staff password from the app.

create or replace function public.reset_staff_password(
  p_user uuid,
  p_password text
)
returns void
language plpgsql
security definer
set search_path = public, auth, extensions
as $$
declare
  me public.profiles;
  target public.profiles;
begin
  me := public.current_profile();
  if me is null or not me.active then
    raise exception 'Not signed in';
  end if;
  if not public.has_perm('manage_users') then
    raise exception 'Missing manage_users';
  end if;
  if p_password is null or char_length(p_password) < 6 then
    raise exception 'Password must be at least 6 characters';
  end if;

  select * into target from public.profiles where id = p_user;
  if target.id is null or target.godown_id <> me.godown_id then
    raise exception 'Unknown user';
  end if;

  update auth.users
    set encrypted_password = crypt(p_password, gen_salt('bf')),
        updated_at = now()
    where id = p_user;
  if not found then
    raise exception 'Unknown user';
  end if;
end;
$$;

revoke all on function public.reset_staff_password(uuid, text) from public;
grant execute on function public.reset_staff_password(uuid, text) to authenticated;

notify pgrst, 'reload schema';
