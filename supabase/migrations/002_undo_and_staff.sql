-- Run once in SQL Editor on the existing ArRange project (after 001_init.sql).
-- Adds: undo that can subtract stock, and admin-created staff logins.

drop function if exists public.apply_movement(uuid, uuid, uuid, public.move_type, integer, boolean);

create or replace function public.apply_movement(
  p_session_id uuid,
  p_rack_id uuid,
  p_sku_id uuid,
  p_type public.move_type,
  p_qty integer,
  p_pack_mode boolean,
  p_adjust_add boolean default true
)
returns public.movements
language plpgsql
security definer
set search_path = public
as $$
declare
  me public.profiles;
  rack public.racks;
  sku public.skus;
  sess public.scan_sessions;
  before_qty integer;
  after_qty integer;
  rec public.movements;
begin
  me := public.current_profile();
  if me is null or not me.active then
    raise exception 'Not signed in';
  end if;
  if p_qty is null or p_qty < 1 then
    raise exception 'Quantity must be at least 1';
  end if;

  if p_type = 'in' and not public.has_perm('stock_in') then
    raise exception 'Missing stock_in';
  end if;
  if p_type = 'out' and not public.has_perm('stock_out') then
    raise exception 'Missing stock_out';
  end if;
  if p_type = 'adjust' and not (
    public.has_perm('undo_own') or public.has_perm('undo_any')
  ) then
    raise exception 'Missing undo permission';
  end if;

  select * into sess from public.scan_sessions where id = p_session_id;
  if sess.id is null or sess.godown_id <> me.godown_id or sess.actor_id <> me.id then
    raise exception 'Unknown session';
  end if;

  select * into rack from public.racks
    where id = p_rack_id and godown_id = me.godown_id and archived_at is null;
  if rack.id is null then
    raise exception 'Unknown rack';
  end if;

  select * into sku from public.skus
    where id = p_sku_id and godown_id = me.godown_id;
  if sku.id is null then
    raise exception 'Unknown item';
  end if;

  insert into public.rack_stock (godown_id, rack_id, sku_id, qty_on_hand)
  values (me.godown_id, rack.id, sku.id, 0)
  on conflict (rack_id, sku_id) do nothing;

  select qty_on_hand into before_qty
  from public.rack_stock
  where rack_id = rack.id and sku_id = sku.id
  for update;

  if p_type = 'out' or (p_type = 'adjust' and p_adjust_add = false) then
    after_qty := before_qty - p_qty;
    if after_qty < 0 then
      raise exception 'Only % on %', before_qty, rack.code;
    end if;
  else
    after_qty := before_qty + p_qty;
  end if;

  update public.rack_stock
    set qty_on_hand = after_qty
    where rack_id = rack.id and sku_id = sku.id;

  insert into public.movements (
    godown_id, rack_id, sku_id, barcode, sku_name, rack_code, actor_name,
    type, qty, qty_before, qty_after, pack_mode, actor_id, session_id
  ) values (
    me.godown_id, rack.id, sku.id, sku.barcode, sku.name, rack.code, me.full_name,
    p_type, p_qty, before_qty, after_qty, coalesce(p_pack_mode, false), me.id, sess.id
  ) returning * into rec;

  update public.scan_sessions
    set rack_id = rack.id,
        line_count = line_count + 1,
        unit_count = unit_count + p_qty
    where id = sess.id;

  update public.profiles set last_seen_at = now() where id = me.id;

  return rec;
end;
$$;

create or replace function public.create_staff(
  p_name text,
  p_email text,
  p_password text,
  p_template public.role_template
)
returns uuid
language plpgsql
security definer
set search_path = public, auth, extensions
as $$
declare
  me public.profiles;
  new_id uuid;
  v_email text;
  v_name text;
begin
  me := public.current_profile();
  if me is null or not me.active then
    raise exception 'Not signed in';
  end if;
  if not public.has_perm('manage_users') then
    raise exception 'Missing manage_users';
  end if;

  v_name := trim(p_name);
  v_email := lower(trim(p_email));
  if v_name is null or v_name = '' then
    raise exception 'Name is required';
  end if;
  if v_email is null or position('@' in v_email) = 0 then
    raise exception 'Email is required';
  end if;
  if p_password is null or char_length(p_password) < 6 then
    raise exception 'Password must be at least 6 characters';
  end if;
  if exists (
    select 1 from public.profiles
    where godown_id = me.godown_id and email = v_email
  ) then
    raise exception 'That email already exists';
  end if;
  if exists (select 1 from auth.users where lower(email) = v_email) then
    raise exception 'That email already exists';
  end if;

  new_id := gen_random_uuid();

  insert into auth.users (
    instance_id,
    id,
    aud,
    role,
    email,
    encrypted_password,
    email_confirmed_at,
    raw_app_meta_data,
    raw_user_meta_data,
    created_at,
    updated_at,
    confirmation_token,
    email_change,
    email_change_token_new,
    recovery_token
  ) values (
    '00000000-0000-0000-0000-000000000000',
    new_id,
    'authenticated',
    'authenticated',
    v_email,
    crypt(p_password, gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('full_name', v_name),
    now(),
    now(),
    '',
    '',
    '',
    ''
  );

  insert into auth.identities (
    user_id,
    identity_data,
    provider,
    provider_id,
    last_sign_in_at,
    created_at,
    updated_at
  ) values (
    new_id,
    jsonb_build_object('sub', new_id::text, 'email', v_email),
    'email',
    new_id::text,
    now(),
    now(),
    now()
  );

  insert into public.profiles (
    id, org_id, godown_id, full_name, email, role_template, active
  ) values (
    new_id, me.org_id, me.godown_id, v_name, v_email, p_template, true
  );

  perform public.seed_permissions(new_id, p_template, me.id);
  return new_id;
end;
$$;

revoke all on function public.apply_movement(uuid, uuid, uuid, public.move_type, integer, boolean, boolean) from public;
revoke all on function public.create_staff(text, text, text, public.role_template) from public;
grant execute on function public.apply_movement(uuid, uuid, uuid, public.move_type, integer, boolean, boolean) to authenticated;
grant execute on function public.create_staff(text, text, text, public.role_template) to authenticated;

notify pgrst, 'reload schema';
