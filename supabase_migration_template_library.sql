-- The template library: campaigns, not messages.
--
-- A row here says "this shape of message was seen", and nothing else. There is
-- no message text, no sender, no phone number and no account id in this table,
-- by design: the shape is what protects the next person, and the prose is what
-- belongs to the person who received it.
--
-- A second sighting of the same shape does not add a row: the fingerprint is the
-- primary key and `seen` goes up, which is what "duplicate strengthens the
-- campaign" means in practice.

create table if not exists public.template_library (
  fingerprint text primary key,
  -- The seven canonical slots: who it claims to be, what it wants, urgency,
  -- link, amount, deadline, action. Canonical tokens only, never the words.
  slots jsonb not null,
  -- Where the first sighting came from: a radar entry, a submitted message, or
  -- the family circle.
  source text not null check (source in ('radar', 'submitted', 'family', 'seed')),
  -- The kind of scam the source named, when it named one.
  category text,
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  -- How many sightings of this campaign we have, never who saw them.
  seen integer not null default 1,
  constraint template_library_slots_are_tokens check (jsonb_typeof(slots) = 'object')
);

create index if not exists template_library_category_idx on public.template_library (category);

alter table public.template_library enable row level security;

-- Supabase grants ALL on a new table in public to anon and authenticated, so a
-- table that means "signed-in read, server write" has to say so. RLS would
-- refuse the writes, but a grant that contradicts the comment above is a bug
-- waiting for someone to add one policy.
revoke all on public.template_library from anon, authenticated;
grant select on public.template_library to authenticated;

-- Anyone signed in may read the library: it holds no personal data.
drop policy if exists "template_library readable" on public.template_library;
create policy "template_library readable" on public.template_library
  for select to authenticated using (true);

-- Writes go through the server, which holds the service key. No client policy.
