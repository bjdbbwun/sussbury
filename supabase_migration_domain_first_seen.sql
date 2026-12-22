-- ---------------------------------------------------------------------------
-- domain_first_seen: the day we met the domain
--
-- Every other signal in the engine comes from somewhere else: a blocklist, a
-- certificate, a page. This table holds the one fact only Sussbury has - the
-- first time a domain appeared in a check - and the counts that go with it.
--
-- What is NOT here is the important part. There is no account id, no email, no
-- address, no text. A person is a key: HMAC(pepper, account || domain), one key
-- per person per domain, so the same person at two domains is two unrelated
-- keys and no row can be turned back into an account. The keys expire after 30
-- days; the counts stay.
--
-- No client reads this table. There is no policy for anon or authenticated, and
-- the function that writes it is callable only with the service key.
--
-- Safe to re-run.
-- ---------------------------------------------------------------------------

create table if not exists public.domain_first_seen (
    domain          text primary key,
    first_seen_at   timestamptz not null default now(),
    last_seen_at    timestamptz not null default now(),
    scan_count      integer not null default 1,
    reporter_count  integer not null default 0,
    flagged_count   integer not null default 0,
    first_verdict   text,
    last_verdict    text,
    constraint domain_first_seen_domain_shape_check
        check (
            domain = lower(domain)
            and char_length(domain) between 3 and 253
            and domain not like 'www.%'
            and domain not like '%.'
            and domain like '%.%'
        ),
    constraint domain_first_seen_counts_check
        check (
            scan_count >= 1
            and reporter_count >= 0
            and reporter_count <= scan_count
            and flagged_count >= 0
            and flagged_count <= scan_count
        ),
    constraint domain_first_seen_verdict_check
        check (
            (first_verdict is null or first_verdict in ('safe', 'suspicious', 'dangerous', 'unknown'))
            and (last_verdict is null or last_verdict in ('safe', 'suspicious', 'dangerous', 'unknown'))
        )
);

comment on table public.domain_first_seen is
    'One row per domain: when a check first carried it, how many checks, how many different people, how many came back suspicious or dangerous. No account id and no text.';
comment on column public.domain_first_seen.reporter_count is
    'How many distinct per-domain keys have reported this domain. A count, never a list.';

create index if not exists domain_first_seen_first_seen_idx
    on public.domain_first_seen (first_seen_at desc);

-- The keys that make reporter_count possible. They are the only rows here that
-- could be mistaken for a person, so they carry an expiry and nothing else.
create table if not exists public.domain_reporter_key (
    domain        text not null references public.domain_first_seen(domain) on delete cascade,
    reporter_key  text not null,
    first_seen_at timestamptz not null default now(),
    expires_at    timestamptz not null default (now() + interval '30 days'),
    primary key (domain, reporter_key),
    constraint domain_reporter_key_shape_check
        check (reporter_key ~ '^[a-f0-9]{64}$')
);

comment on table public.domain_reporter_key is
    'HMAC(pepper, account || domain) per reporter, so one person at two domains is two unrelated keys. Deleted after 30 days; reporter_count keeps the total.';

create index if not exists domain_reporter_key_expiry_idx
    on public.domain_reporter_key (expires_at);

-- ---------------------------------------------------------------------------
-- Row level security: nobody but the service key
-- ---------------------------------------------------------------------------

alter table public.domain_first_seen enable row level security;
alter table public.domain_reporter_key enable row level security;

do $$
begin
    if not exists (
        select 1 from pg_policies
        where schemaname = 'public' and tablename = 'domain_first_seen' and policyname = 'domain_first_seen_no_client_access'
    ) then
        -- A policy that is false for everyone: the table is not client-readable,
        -- and the service role bypasses RLS as usual.
        create policy domain_first_seen_no_client_access on public.domain_first_seen
            for select using (false);
    end if;
    if not exists (
        select 1 from pg_policies
        where schemaname = 'public' and tablename = 'domain_reporter_key' and policyname = 'domain_reporter_key_no_client_access'
    ) then
        create policy domain_reporter_key_no_client_access on public.domain_reporter_key
            for select using (false);
    end if;
end;
$$;

revoke all on public.domain_first_seen from anon, authenticated;
revoke all on public.domain_reporter_key from anon, authenticated;

-- ---------------------------------------------------------------------------
-- One sighting, recorded once
--
-- Called after the checks and before the card is drawn. It returns the row as
-- it stands after this sighting, so the caller can read first_seen_at and the
-- counts without a second query and without a race between two scans of the
-- same new domain.
-- ---------------------------------------------------------------------------

create or replace function public.record_domain_sighting(
    p_domain text,
    p_reporter_key text,
    p_verdict text
)
returns table (
    domain text,
    first_seen_at timestamptz,
    last_seen_at timestamptz,
    scan_count integer,
    reporter_count integer,
    flagged_count integer,
    first_verdict text,
    last_verdict text,
    is_new boolean
)
language plpgsql
security definer
set search_path = public
as $$
declare
    v_domain text := lower(trim(p_domain));
    v_verdict text := case when p_verdict in ('safe', 'suspicious', 'dangerous', 'unknown') then p_verdict else null end;
    v_flagged integer := case when p_verdict in ('suspicious', 'dangerous') then 1 else 0 end;
    v_is_new boolean := false;
begin
    if v_domain is null or v_domain = '' then
        return;
    end if;

    insert into public.domain_first_seen as d (domain, first_verdict, last_verdict, flagged_count)
    values (v_domain, v_verdict, v_verdict, v_flagged)
    on conflict (domain) do nothing;

    v_is_new := found;

    if not v_is_new then
        update public.domain_first_seen as d
        set last_seen_at = now(),
            scan_count = d.scan_count + 1,
            flagged_count = d.flagged_count + v_flagged,
            last_verdict = coalesce(v_verdict, d.last_verdict)
        where d.domain = v_domain;
    end if;

    -- A key that is already on the row changes nothing; a new one moves the
    -- count by one. The count never goes down, even after the key expires.
    if p_reporter_key ~ '^[a-f0-9]{64}$' then
        insert into public.domain_reporter_key (domain, reporter_key)
        values (v_domain, p_reporter_key)
        on conflict do nothing;

        if found then
            update public.domain_first_seen as d
            set reporter_count = d.reporter_count + 1
            where d.domain = v_domain;
        end if;
    end if;

    return query
        select d.domain, d.first_seen_at, d.last_seen_at, d.scan_count, d.reporter_count,
               d.flagged_count, d.first_verdict, d.last_verdict, v_is_new
        from public.domain_first_seen d
        where d.domain = v_domain;
end;
$$;

revoke all on function public.record_domain_sighting(text, text, text) from public, anon, authenticated;
grant execute on function public.record_domain_sighting(text, text, text) to service_role;

-- ---------------------------------------------------------------------------
-- Expiry
--
-- The keys are the only rows that name anyone, even pseudonymously, so they go
-- after 30 days. The daily cron calls this; running it twice is harmless.
-- ---------------------------------------------------------------------------

create or replace function public.prune_domain_reporter_keys()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
    v_deleted integer;
begin
    delete from public.domain_reporter_key where expires_at < now();
    get diagnostics v_deleted = row_count;
    return v_deleted;
end;
$$;

revoke all on function public.prune_domain_reporter_keys() from public, anon, authenticated;
grant execute on function public.prune_domain_reporter_keys() to service_role;
