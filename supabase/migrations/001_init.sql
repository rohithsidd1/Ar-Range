-- AR Range — production schema (email + password login, one org, one godown)
-- Paste this whole file into Supabase → SQL Editor → Run.
-- Safe to run once on an empty project. Do not run twice.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------

create type public.role_template as enum ('admin', 'supervisor', 'floor', 'custom');
create type public.move_type as enum ('in', 'out', 'adjust');
create type public.session_type as enum ('in', 'out');
create type public.permission_key as enum (
  'stock_in',
  'stock_out',
  'find_stock',
  'view_history',
  'create_sku',
  'edit_sku',
  'create_rack',
  'edit_rack',
  'archive_rack',
  'undo_own',
  'undo_any',
  'manage_users',
  'manage_permissions'
);

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.organisations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);

create table public.godowns (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organisations (id),
  name text not null,
  address text not null default '',
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  org_id uuid not null references public.organisations (id),
  godown_id uuid not null references public.godowns (id),
  full_name text not null,
  email text not null,
  role_template public.role_template not null default 'custom',
  active boolean not null default true,
  last_seen_at timestamptz,
  created_at timestamptz not null default now(),
  unique (godown_id, email)
);

create table public.user_permissions (
  user_id uuid not null references public.profiles (id) on delete cascade,
  permission public.permission_key not null,
  granted boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles (id),
  primary key (user_id, permission)
);

create table public.permission_audit (
  id bigint generated always as identity primary key,
  godown_id uuid not null references public.godowns (id),
  actor_id uuid not null references public.profiles (id),
  target_user_id uuid not null references public.profiles (id),
  permission public.permission_key not null,
  old_value boolean,
  new_value boolean not null,
  created_at timestamptz not null default now()
);

create table public.racks (
  id uuid primary key default gen_random_uuid(),
  godown_id uuid not null references public.godowns (id),
  code text not null,
  zone text not null default '',
  note text not null default '',
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  archived_at timestamptz,
  unique (godown_id, code)
);

create table public.skus (
  id uuid primary key default gen_random_uuid(),
  godown_id uuid not null references public.godowns (id),
  barcode text not null,
  sku_code text not null,
  name text not null,
  pack_qty integer not null default 1 check (pack_qty >= 1),
  image_url text,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (godown_id, barcode),
  unique (godown_id, sku_code)
);

create table public.rack_stock (
  id uuid primary key default gen_random_uuid(),
  godown_id uuid not null references public.godowns (id),
  rack_id uuid not null references public.racks (id),
  sku_id uuid not null references public.skus (id),
  qty_on_hand integer not null default 0 check (qty_on_hand >= 0),
  unique (rack_id, sku_id)
);

create table public.scan_sessions (
  id uuid primary key default gen_random_uuid(),
  godown_id uuid not null references public.godowns (id),
  rack_id uuid references public.racks (id),
  type public.session_type not null,
  actor_id uuid not null references public.profiles (id),
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  line_count integer not null default 0,
  unit_count integer not null default 0
);

create table public.movements (
  id bigint generated always as identity primary key,
  godown_id uuid not null references public.godowns (id),
  rack_id uuid not null references public.racks (id),
  sku_id uuid not null references public.skus (id),
  barcode text not null,
  sku_name text not null,
  rack_code text not null,
  actor_name text not null,
  type public.move_type not null,
  qty integer not null check (qty > 0),
  qty_before integer not null,
  qty_after integer not null,
  pack_mode boolean not null default false,
  actor_id uuid not null references public.profiles (id),
  session_id uuid references public.scan_sessions (id),
  note text not null default '',
  created_at timestamptz not null default now()
);

create index movements_godown_created_idx on public.movements (godown_id, created_at desc);
create index movements_barcode_idx on public.movements (godown_id, barcode);
create index movements_rack_idx on public.movements (rack_id, created_at desc);
create index movements_actor_idx on public.movements (actor_id, created_at desc);
create index rack_stock_sku_idx on public.rack_stock (sku_id);
create index skus_name_idx on public.skus (godown_id, name);
create index racks_zone_idx on public.racks (godown_id, zone);

-- ---------------------------------------------------------------------------
-- Helpers (security definer so RLS does not recurse)
-- ---------------------------------------------------------------------------

create or replace function public.current_profile()
returns public.profiles
language sql
stable
security definer
set search_path = public
as $$
  select * from public.profiles where id = auth.uid()
$$;

create or replace function public.current_godown_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select godown_id from public.profiles where id = auth.uid() and active = true
$$;

create or replace function public.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and active = true
  )
$$;

create or replace function public.has_perm(p public.permission_key)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((
    select granted
    from public.user_permissions
    where user_id = auth.uid() and permission = p
  ), false)
  and public.is_active_user()
$$;

create or replace function public.template_permissions(p public.role_template)
returns public.permission_key[]
language sql
immutable
as $$
  select case p
    when 'admin' then enum_range(null::public.permission_key)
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

create or replace function public.seed_permissions(
  p_user uuid,
  p_template public.role_template,
  p_by uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  k public.permission_key;
  granted boolean;
begin
  foreach k in array enum_range(null::public.permission_key)
  loop
    granted := k = any (public.template_permissions(p_template));
    insert into public.user_permissions (user_id, permission, granted, updated_by)
    values (p_user, k, granted, p_by)
    on conflict (user_id, permission) do update
      set granted = excluded.granted,
          updated_at = now(),
          updated_by = excluded.updated_by;
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------

create or replace function public.touch_sku_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger skus_touch
before update on public.skus
for each row execute function public.touch_sku_updated_at();

create or replace function public.forbid_barcode_change_after_move()
returns trigger
language plpgsql
as $$
begin
  if new.barcode is distinct from old.barcode
     and exists (select 1 from public.movements m where m.sku_id = old.id)
  then
    raise exception 'Barcode cannot change after the first movement';
  end if;
  return new;
end;
$$;

create trigger skus_barcode_lock
before update on public.skus
for each row execute function public.forbid_barcode_change_after_move();

create or replace function public.forbid_movement_mutate()
returns trigger
language plpgsql
as $$
begin
  raise exception 'Movements are append-only';
end;
$$;

create trigger movements_no_update
before update on public.movements
for each row execute function public.forbid_movement_mutate();

create trigger movements_no_delete
before delete on public.movements
for each row execute function public.forbid_movement_mutate();

create or replace function public.protect_last_admin()
returns trigger
language plpgsql
as $$
declare
  admins integer;
begin
  if old.role_template = 'admin' and (new.active = false or new.role_template is distinct from 'admin') then
    select count(*) into admins
    from public.profiles
    where godown_id = old.godown_id
      and role_template = 'admin'
      and active = true
      and id <> old.id;
    if admins < 1 then
      raise exception 'Cannot disable or demote the last admin';
    end if;
  end if;
  return new;
end;
$$;

create trigger profiles_last_admin
before update on public.profiles
for each row execute function public.protect_last_admin();

create or replace function public.limit_self_profile_update()
returns trigger
language plpgsql
as $$
begin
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

create trigger profiles_self_limit
before update on public.profiles
for each row execute function public.limit_self_profile_update();

-- ---------------------------------------------------------------------------
-- RPCs the app will call
-- ---------------------------------------------------------------------------

create or replace function public.set_permission(
  p_user uuid,
  p_permission public.permission_key,
  p_granted boolean
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me public.profiles;
  target public.profiles;
  old_val boolean;
begin
  me := public.current_profile();
  if me is null or not me.active then
    raise exception 'Not signed in';
  end if;
  if not public.has_perm('manage_permissions') then
    raise exception 'Missing manage_permissions';
  end if;
  if me.id = p_user and p_permission = 'manage_users' and p_granted = false then
    raise exception 'You cannot take manage_users from yourself';
  end if;

  select * into target from public.profiles where id = p_user;
  if target.godown_id <> me.godown_id then
    raise exception 'Wrong godown';
  end if;
  if target.role_template = 'admin' then
    raise exception 'Admin ticks are display-only';
  end if;

  select granted into old_val
  from public.user_permissions
  where user_id = p_user and permission = p_permission;

  insert into public.user_permissions (user_id, permission, granted, updated_by)
  values (p_user, p_permission, p_granted, me.id)
  on conflict (user_id, permission) do update
    set granted = excluded.granted,
        updated_at = now(),
        updated_by = excluded.updated_by;

  insert into public.permission_audit (
    godown_id, actor_id, target_user_id, permission, old_value, new_value
  ) values (
    me.godown_id, me.id, p_user, p_permission, coalesce(old_val, false), p_granted
  );
end;
$$;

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

create or replace function public.start_scan_session(
  p_type public.session_type,
  p_rack_id uuid
)
returns public.scan_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  me public.profiles;
  rec public.scan_sessions;
begin
  me := public.current_profile();
  if me is null or not me.active then
    raise exception 'Not signed in';
  end if;
  if p_type = 'in' and not public.has_perm('stock_in') then
    raise exception 'Missing stock_in';
  end if;
  if p_type = 'out' and not public.has_perm('stock_out') then
    raise exception 'Missing stock_out';
  end if;
  if p_rack_id is not null then
    if not exists (
      select 1 from public.racks
      where id = p_rack_id and godown_id = me.godown_id and archived_at is null
    ) then
      raise exception 'Unknown rack';
    end if;
  end if;

  insert into public.scan_sessions (godown_id, rack_id, type, actor_id)
  values (me.godown_id, p_rack_id, p_type, me.id)
  returning * into rec;
  return rec;
end;
$$;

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

create or replace function public.archive_rack(p_rack_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me public.profiles;
  held integer;
begin
  me := public.current_profile();
  if not public.has_perm('archive_rack') then
    raise exception 'Missing archive_rack';
  end if;
  select coalesce(sum(qty_on_hand), 0) into held
  from public.rack_stock
  where rack_id = p_rack_id;
  if held > 0 then
    raise exception 'Empty the rack before archive. % units remain.', held;
  end if;
  update public.racks
    set archived_at = now()
    where id = p_rack_id and godown_id = me.godown_id and archived_at is null;
  if not found then
    raise exception 'Unknown rack';
  end if;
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

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.organisations enable row level security;
alter table public.godowns enable row level security;
alter table public.profiles enable row level security;
alter table public.user_permissions enable row level security;
alter table public.permission_audit enable row level security;
alter table public.racks enable row level security;
alter table public.skus enable row level security;
alter table public.rack_stock enable row level security;
alter table public.scan_sessions enable row level security;
alter table public.movements enable row level security;

create policy org_select on public.organisations
  for select using (id = (select org_id from public.current_profile()));

create policy godown_select on public.godowns
  for select using (id = public.current_godown_id());

create policy godown_update on public.godowns
  for update using (
    id = public.current_godown_id() and public.has_perm('manage_users')
  );

create policy profiles_select on public.profiles
  for select using (godown_id = public.current_godown_id());

create policy profiles_update_self on public.profiles
  for update using (id = auth.uid());

create policy profiles_update_admin on public.profiles
  for update using (
    godown_id = public.current_godown_id() and public.has_perm('manage_users')
  );

create policy perms_select on public.user_permissions
  for select using (
    user_id in (select id from public.profiles where godown_id = public.current_godown_id())
  );

create policy audit_select on public.permission_audit
  for select using (godown_id = public.current_godown_id());

create policy racks_select on public.racks
  for select using (godown_id = public.current_godown_id());

create policy racks_insert on public.racks
  for insert with check (
    godown_id = public.current_godown_id() and public.has_perm('create_rack')
  );

create policy racks_update on public.racks
  for update using (
    godown_id = public.current_godown_id() and public.has_perm('edit_rack')
  );

create policy skus_select on public.skus
  for select using (godown_id = public.current_godown_id());

create policy skus_insert on public.skus
  for insert with check (
    godown_id = public.current_godown_id() and public.has_perm('create_sku')
  );

create policy skus_update on public.skus
  for update using (
    godown_id = public.current_godown_id() and public.has_perm('edit_sku')
  );

create policy stock_select on public.rack_stock
  for select using (godown_id = public.current_godown_id());

create policy sessions_select on public.scan_sessions
  for select using (godown_id = public.current_godown_id());

create policy sessions_update on public.scan_sessions
  for update using (actor_id = auth.uid() and godown_id = public.current_godown_id());

create policy moves_select on public.movements
  for select using (
    godown_id = public.current_godown_id()
    and (
      public.has_perm('view_history')
      or public.has_perm('find_stock')
      or actor_id = auth.uid()
    )
  );

-- Writes to stock/movements go through apply_movement(), not direct inserts.

grant usage on schema public to anon, authenticated;
grant select on all tables in schema public to authenticated;
grant insert, update on public.racks, public.skus, public.godowns, public.profiles to authenticated;
grant update on public.scan_sessions to authenticated;
grant execute on all functions in schema public to authenticated;

notify pgrst, 'reload schema';
