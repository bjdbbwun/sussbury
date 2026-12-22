-- ---------------------------------------------------------------------------
-- The two ends of the circle can both let go, and each one only of their own.
--
-- A person decides what their circle sees, and can leave the circle. A guardian
-- can take a member out of their own circle. Neither can do it to somebody
-- else's, and no call reports anything about an account it does not belong to.
--
-- Additive only: three new functions, nothing dropped, nothing rewritten.
-- Safe to re-run.
-- ---------------------------------------------------------------------------

-- The person decides what is shared about them. Their own row only.
create or replace function public.set_share_level(p_level text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_uid uuid := auth.uid();
begin
    if v_uid is null then
        raise exception 'not authenticated' using errcode = '28000';
    end if;
    if p_level not in ('checks', 'alerts', 'location') then
        raise exception 'unknown share level' using errcode = '22023';
    end if;
    update public.profiles set share_level = p_level where id = v_uid;
    return jsonb_build_object('ok', true, 'level', p_level);
end;
$$;

revoke all on function public.set_share_level(text) from public, anon;
grant execute on function public.set_share_level(text) to authenticated;

-- The person leaves the circle. The guardian keeps their own account and their
-- own alerts; the link goes, and the alerts that were already sent stay where
-- they are because they are the guardian's record, not the person's.
create or replace function public.leave_circle()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_uid uuid := auth.uid();
begin
    if v_uid is null then
        raise exception 'not authenticated' using errcode = '28000';
    end if;
    update public.profiles set guardian_id = null where id = v_uid;
    return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.leave_circle() from public, anon;
grant execute on function public.leave_circle() to authenticated;

-- The guardian takes a member out of their own circle. The condition is the
-- whole guard: a row is only touched when this caller is the guardian on it.
create or replace function public.remove_member(p_senior_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_uid uuid := auth.uid();
    v_changed integer;
begin
    if v_uid is null then
        raise exception 'not authenticated' using errcode = '28000';
    end if;
    update public.profiles
       set guardian_id = null
     where id = p_senior_id and guardian_id = v_uid;
    get diagnostics v_changed = row_count;
    -- The answer is the same whether the row was somebody else's or nobody's:
    -- this call never says whether an account exists.
    return jsonb_build_object('ok', v_changed > 0);
end;
$$;

revoke all on function public.remove_member(uuid) from public, anon;
grant execute on function public.remove_member(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Proof, in the SQL editor, writing nothing:
--
--   begin;
--   set local role authenticated;
--   select set_config('request.jwt.claims', '{"sub":"<a member>"}', true);
--   select public.set_share_level('alerts');   -- ok true
--   select public.set_share_level('everything'); -- raises 22023
--   select public.remove_member('<some other member>'); -- ok false, nothing written
--   rollback;
-- ---------------------------------------------------------------------------
