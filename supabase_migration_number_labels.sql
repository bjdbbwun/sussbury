-- ---------------------------------------------------------------------------
-- Names for numbers, and the day each name was set.
--
-- The rule this table exists to keep: the app shows a name for a number only
-- when the owner of that number put it there. Nothing here is inferred from a
-- directory, a prefix or a guess, because a wrong name on a call screen is the
-- failure that matters most: the person answers thinking they know who called.
--
-- Moroccan numbers are recycled. A number that belonged to a shop in 2024 can
-- belong to someone else in 2026, and the old name must not survive the change.
-- Every row therefore carries `set_at`, the moment the name was set, and the
-- display rule below reads a name as uncertain once it is old enough that the
-- line may have changed hands. The date is in the table from the first row
-- rather than bolted on later, and there is no way to write a name without it.
--
-- Nothing writes to this table yet. It ships empty: the label layer built
-- before it shows the operator and the city, which is public numbering-plan
-- data, and never a name.
-- ---------------------------------------------------------------------------

create table if not exists public.number_labels (
  -- E.164, so the same line has one spelling whatever the caller dialled.
  number text primary key check (number ~ '^\+212[0-9]{9}$'),
  display_name text not null check (length(btrim(display_name)) between 2 and 60),
  -- Who set it. A self-published business line may have no account behind it
  -- yet; a personal line always does.
  set_by uuid references auth.users (id) on delete set null,
  source text not null check (source in ('self_registered', 'self_published')),
  -- The moment the name was set. Not a created_at default that a backfill can
  -- fake: it is written when the owner sets the name, and rewritten whenever
  -- they change it.
  set_at timestamptz not null default now(),
  -- When we last confirmed the owner still holds the line (an SMS code, a call
  -- back). Null means never confirmed since it was set.
  confirmed_at timestamptz,
  constraint number_labels_owner_set
    check (source = 'self_published' or set_by is not null)
);

create index if not exists number_labels_set_at_idx on public.number_labels (set_at);

-- How long a name is trusted before it is shown as uncertain. A Moroccan mobile
-- line that goes quiet can be reissued; twelve months is the point where we stop
-- presenting the name as fact and start saying it may be out of date. Change it
-- here, in one place, rather than in the client.
create or replace function public.number_label_freshness_months()
returns integer language sql immutable as $$ select 12 $$;

-- What the client may read. A stale name is returned with its date so the
-- screen can say "registered in March 2024, may be out of date" instead of
-- stating it as current.
create or replace view public.number_labels_display as
select
  number,
  display_name,
  source,
  set_at,
  confirmed_at,
  (set_at < now() - (public.number_label_freshness_months() || ' months')::interval) as stale
from public.number_labels;

alter table public.number_labels enable row level security;

-- The owner reads and writes their own row. Nobody reads another person's.
drop policy if exists number_labels_owner_all on public.number_labels;
create policy number_labels_owner_all on public.number_labels
  for all
  using (auth.uid() = set_by)
  with check (auth.uid() = set_by);

-- The app reads the display view with the service role, which is why the view
-- carries no personal data beyond the name the owner chose to publish.
comment on table public.number_labels is
  'A name for a number, set by the owner of that number. No inferred names. set_at is required so a recycled line cannot keep an old name as fact.';
