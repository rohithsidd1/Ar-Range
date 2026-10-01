-- AR Range migration 009 — app_config + notification purge.
-- Run AFTER 008 succeeded. Additive and idempotent.

create table if not exists public.app_config (
  godown_id uuid primary key references public.godowns (id),
  min_version text not null default '2.0.0',
  notice text not null default ''
);

alter table public.app_config enable row level security;

drop policy if exists app_config_select on public.app_config;
create policy app_config_select on public.app_config
  for select using (godown_id = public.current_godown_id());

drop policy if exists app_config_update on public.app_config;
create policy app_config_update on public.app_config
  for update using (
    godown_id = public.current_godown_id()
    and public.has_perm('manage_users')
  );

insert into public.app_config (godown_id)
select id from public.godowns
on conflict (godown_id) do nothing;

create or replace function public.purge_old_notifications()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  delete from public.notifications
  where (read_at is not null and read_at < now() - interval '90 days')
     or (read_at is null and created_at < now() - interval '180 days');
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function public.purge_old_notifications() from authenticated;

-- Nightly purge at 03:00 when pg_cron is available; otherwise a notice
-- (see docs/RUNBOOK.md "Nightly notification purge" for the manual call).
do $$
begin
  begin
    create extension if not exists pg_cron;
  exception when others then
    raise notice 'pg_cron unavailable: run select public.purge_old_notifications() nightly via RUNBOOK.';
    return;
  end;
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    begin
      perform cron.schedule(
        'ar-purge-notifications',
        '0 3 * * *',
        'select public.purge_old_notifications()'
      );
    exception when others then
      -- Re-apply clean: job already scheduled.
      null;
    end;
  else
    raise notice 'pg_cron unavailable: run select public.purge_old_notifications() nightly via RUNBOOK.';
  end if;
exception when others then
  raise notice 'pg_cron unavailable: run select public.purge_old_notifications() nightly via RUNBOOK.';
end;
$$;

notify pgrst, 'reload schema';
