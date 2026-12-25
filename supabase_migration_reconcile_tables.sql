-- ---------------------------------------------------------------------------
-- The four tables the app uses that no migration created
--
-- Read out of the live catalog on 2026-12-25. The other 39 unmanaged tables are
-- either unused or on the drop list; codifying them here would make a restore
-- rebuild tables nobody reads. These four are the ones the running app touches.
--
-- Safe to re-run: every statement is guarded.
-- ---------------------------------------------------------------------------

create table if not exists public.audit_logs (
    id uuid default gen_random_uuid() not null,
    user_id uuid,
    action text not null,
    resource text,
    resource_id uuid,
    ip_address inet,
    user_agent text,
    success boolean default true,
    created_at timestamp with time zone default now(),
    constraint audit_logs_pkey PRIMARY KEY (id)
);
alter table public.audit_logs drop constraint if exists audit_logs_user_id_fkey;
alter table public.audit_logs add constraint audit_logs_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL;
create index if not exists idx_audit_action ON public.audit_logs USING btree (action);
create index if not exists idx_audit_user ON public.audit_logs USING btree (user_id);
alter table public.audit_logs enable row level security;
revoke all on public.audit_logs from anon, authenticated;

create table if not exists public.brand_registry (
    brand_id text not null,
    name text not null,
    aliases text[] not null,
    official_domains text[] not null,
    category text not null,
    confidence text not null,
    evidence text,
    source_url text,
    recorded_at timestamp with time zone default now() not null,
    constraint brand_registry_pkey PRIMARY KEY (brand_id)
);
alter table public.brand_registry enable row level security;
revoke all on public.brand_registry from anon, authenticated;

create table if not exists public.signin_attempts (
    user_id uuid not null,
    failed integer default 0 not null,
    window_started_at timestamp with time zone default now() not null,
    locked_until timestamp with time zone,
    constraint signin_attempts_pkey PRIMARY KEY (user_id)
);
alter table public.signin_attempts enable row level security;
revoke all on public.signin_attempts from anon, authenticated;

create table if not exists public.threat_hosts_cache (
    version text not null,
    hosts text not null,
    host_count integer not null,
    built_at timestamp with time zone default now() not null,
    constraint threat_hosts_cache_pkey PRIMARY KEY (version)
);
alter table public.threat_hosts_cache enable row level security;
revoke all on public.threat_hosts_cache from anon, authenticated;

