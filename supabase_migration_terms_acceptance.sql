-- Where the terms acceptance is kept.
--
-- The onboarding says a person accepted the terms, and nothing recorded when.
-- One nullable column, no default and no backfill: a row that has it accepted
-- them at that moment, and a row that does not is a person who has not been
-- asked yet. Reading it as "accepted, date unknown" would be a claim nobody
-- made.
--
-- No policy and no grant change. A signed-in user cannot write their own
-- profiles row from the browser (the table-level UPDATE grant was removed in
-- the hardening migration, and only full_name and language were given back at
-- column level), and profile writes already go through the server, which holds
-- the service key: POST /api/v1/profile and POST /api/v1/family/seen. The terms
-- stamp belongs in that same path, not in a new grant.
--
-- Safe to re-run.

alter table public.profiles add column if not exists terms_accepted_at timestamptz;
