-- ---------------------------------------------------------------------------
-- A message from a person to the operator.
--
-- The settings screen, the about screen, the terms and the privacy policy point
-- at "the contact page in the app". Until now that page was a paragraph of
-- text: there was nowhere for a message to go. This is the table it goes into,
-- and the owner reads it in the owner dashboard.
--
-- The page is public, and so is this table's use: the documents are read before
-- someone makes an account, so a message can arrive from a visitor with no
-- account at all. Such a row carries user_id NULL and its own from_email, which
-- is the only way a reply can reach them. A signed-in sender's address comes
-- from the account.
--
-- No email leaves the app: the deployment has no mail provider, and a form that
-- says "sent" while nothing arrives is worse than no form. The row is the
-- delivery, and it is a real one: the owner reads it, and the person is told
-- their message arrived, which is true.
--
-- Read back only through the service role (there is no select policy), so one
-- account can never read another's message.
-- ---------------------------------------------------------------------------

create table if not exists public.contact_messages (
    id uuid primary key default gen_random_uuid(),
    user_id uuid references auth.users(id) on delete set null,
    from_email text,
    subject text not null,
    body text not null,
    status text not null default 'new' check (status in ('new', 'read')),
    created_at timestamptz not null default now(),
    read_at timestamptz
);

alter table public.contact_messages enable row level security;

-- A person files their own message. Nobody reads anything back through the
-- anon key: the owner's view goes through the server, which holds the service
-- role and checks the owner allowlist.
drop policy if exists "People file their own message" on public.contact_messages;
create policy "People file their own message" on public.contact_messages
    for insert to authenticated with check (user_id = auth.uid());

create index if not exists contact_messages_created_at_idx
    on public.contact_messages (created_at desc);

-- Deleting an account takes the messages with it. The foreign key is ON DELETE
-- SET NULL, so the database alone would keep the message and only forget who
-- wrote it; account-delete.ts deletes the rows explicitly, before the profile
-- goes, and its test holds that no row for the account survives.
--
-- A visitor with no account has no deletion to trigger: their row is held by
-- from_email and nothing else, and it is answered and then kept as the
-- correspondence it is.
