-- Truncate the p3 rack tables created by seed_demo.sql. TEST PROJECTS ONLY.
-- Run after a demo that used 012 features, before re-seeding. Does NOT
-- delete auth users, sheets or stock rows (drop the whole demo with
-- reset.sql instead).
truncate table
  public.sku_rack_audit,
  public.sku_rack_overrides,
  public.rack_requests,
  public.sku_racks;
