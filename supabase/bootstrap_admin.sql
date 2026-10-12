-- Run AFTER 001_init.sql, and AFTER you created the first Auth user.
-- Apostrophes in names must be doubled: Sidd's → Sidd''s

do $$
declare
  v_user_text text := 'da28e0b2-3156-4246-be34-2cbeab6abced';
  v_email text := 'admin@demo.local';
  v_name text := 'Demo Admin';
  v_godown text := 'Demo Godown';
  v_user uuid;
  v_org uuid;
  v_godown_id uuid;
begin
  if v_user_text = 'PASTE-AUTH-USER-UUID-HERE' or v_email = 'you@example.com' then
    raise exception 'Fill in your Auth UUID, email, name and godown first';
  end if;
  v_user := v_user_text::uuid;

  if exists (select 1 from public.profiles) then
    raise exception 'Already bootstrapped. Do not run this again.';
  end if;

  insert into public.organisations (name)
  values (v_godown)
  returning id into v_org;

  insert into public.godowns (org_id, name)
  values (v_org, v_godown)
  returning id into v_godown_id;

  insert into public.profiles (
    id, org_id, godown_id, full_name, email, role_template, active
  ) values (
    v_user, v_org, v_godown_id, v_name, lower(v_email), 'admin', true
  );

  perform public.seed_permissions(v_user, 'admin', v_user);
end;
$$;
