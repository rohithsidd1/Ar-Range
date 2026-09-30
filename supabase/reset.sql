-- Wipe AR Range tables so you can run 001_init.sql once, cleanly.
-- Does NOT delete Authentication users.
-- SQL Editor → New query → paste → Run.

drop table if exists public.movements cascade;
drop table if exists public.scan_sessions cascade;
drop table if exists public.rack_stock cascade;
drop table if exists public.skus cascade;
drop table if exists public.racks cascade;
drop table if exists public.permission_audit cascade;
drop table if exists public.user_permissions cascade;
drop table if exists public.profiles cascade;
drop table if exists public.godowns cascade;
drop table if exists public.organisations cascade;

drop type if exists public.permission_key cascade;
drop type if exists public.role_template cascade;
drop type if exists public.move_type cascade;
drop type if exists public.session_type cascade;
