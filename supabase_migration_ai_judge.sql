-- ---------------------------------------------------------------------------
-- The model layer: answer cache and daily budget
--
-- Two tables and one function. The cache means the same message is never paid
-- for twice. The budget means the free daily allowance cannot be spent by a
-- crowd, and that the app can say honestly "not today" instead of failing.
--
-- Safe to re-run: everything is IF NOT EXISTS or CREATE OR REPLACE.
-- ---------------------------------------------------------------------------

-- Four columns of the answer, and nothing else. The model's reply quotes the
-- message back in its evidence phrases, so the reply itself is never stored:
-- Cloudflare's non-retention promise covers Cloudflare, not a table of ours.
create table if not exists public.ai_judge_cache (
    key          text primary key,
    verdict      text not null,
    reason_code  text not null,
    confidence   integer not null,
    model        text not null,
    neurons      double precision,
    created_at   timestamptz not null default now()
);

comment on table public.ai_judge_cache is
    'Validated verdicts from the Workers AI judge: verdict, reason code, confidence, model. Never the reply or the message.';

create index if not exists ai_judge_cache_created_at_idx
    on public.ai_judge_cache (created_at);

create table if not exists public.ai_judge_usage (
    day    date not null,
    scope  text not null,
    count  integer not null default 0,
    primary key (day, scope)
);

comment on table public.ai_judge_usage is
    'Model calls taken per UTC day and scope. Incremented by ai_judge_take only.';

-- Only the service role touches these. No policies means no access for anyone
-- holding the anon key, which is the client's key.
alter table public.ai_judge_cache enable row level security;
alter table public.ai_judge_usage enable row level security;

revoke all on public.ai_judge_cache from public, anon, authenticated;
revoke all on public.ai_judge_usage from public, anon, authenticated;

-- One statement, so two serverless instances cannot both take the last unit.
-- Returns the new count while it is within the limit, and the count unchanged
-- (over the limit) once it is spent, so the caller can tell the two apart.
create or replace function public.ai_judge_take(p_scope text, p_limit integer)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
    current_count integer;
    today date := (now() at time zone 'utc')::date;
begin
    insert into public.ai_judge_usage (day, scope, count)
    values (today, p_scope, 1)
    on conflict (day, scope) do update
        set count = public.ai_judge_usage.count + 1
        where public.ai_judge_usage.count < p_limit
    returning count into current_count;

    if current_count is null then
        -- The row exists and is already at the limit: report the limit + 1 so
        -- the caller sees a refusal rather than a stale allowance.
        select count into current_count
        from public.ai_judge_usage
        where day = today and scope = p_scope;
        return coalesce(current_count, p_limit) + 1;
    end if;

    return current_count;
end;
$$;

revoke all on function public.ai_judge_take(text, integer) from public, anon, authenticated;
grant execute on function public.ai_judge_take(text, integer) to service_role;

-- Old answers are not worth keeping for ever, and the table should not grow
-- without bound. Thirty days matches the cache lifetime the app assumes.
create or replace function public.ai_judge_prune(p_days integer default 30)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
    removed integer;
begin
    delete from public.ai_judge_cache
    where created_at < now() - make_interval(days => greatest(p_days, 1));
    get diagnostics removed = row_count;
    return removed;
end;
$$;

revoke all on function public.ai_judge_prune(integer) from public, anon, authenticated;
grant execute on function public.ai_judge_prune(integer) to service_role;
