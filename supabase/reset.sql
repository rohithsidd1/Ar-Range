-- FULL WIPE. Demo/test databases only. No undo.
-- Destroys every table, function, trigger, type and row in public, plus all
-- Auth users. Storage objects must be deleted via Dashboard → Storage
-- (direct SQL deletes are blocked). SQL Editor → New query → paste → Run.
-- Afterwards run migrations 001 through 014 in numeric order, then
-- bootstrap_admin.sql, then verify/seed_demo.sql.

drop schema public cascade;
create schema public;
grant all on schema public to postgres, anon, authenticated, service_role;
delete from auth.users;
notify pgrst, 'reload schema';
