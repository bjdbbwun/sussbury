-- ---------------------------------------------------------------------------
-- What a person shares with their circle, and who is in it.
--
-- Three levels, and each one changes what the server does, not only what a
-- screen says:
--
--   checks    the guardian sees verdicts and nothing else. No push at all.
--   alerts    the same, plus a push on a dangerous check.
--   location  the same, plus where the person was when they pressed SOS.
--
-- Additive only. No row and no existing column is removed, and no existing
-- function loses its signature: the phone invite is a new function beside the
-- email one, and the level is carried onto the profile by a trigger rather than
-- by rewriting a function whose body this file does not own.
--
-- Safe to re-run.
-- ---------------------------------------------------------------------------

alter table public.profiles add column if not exists share_level text;
update public.profiles set share_level = 'checks' where share_level is null;
alter table public.profiles alter column share_level set default 'checks';
alter table public.profiles alter column share_level set not null;

alter table public.profiles drop constraint if exists profiles_share_level_check;
alter table public.profiles
    add constraint profiles_share_level_check
    check (share_level in ('checks', 'alerts', 'location'));

-- The last time the account was seen, so the circle can say «متصل» instead of
-- guessing. Written on each check, which is the only activity this app has.
alter table public.profiles add column if not exists last_seen timestamptz;
create index if not exists profiles_last_seen_idx on public.profiles (last_seen);

-- ---------------------------------------------------------------------------
-- An invite by phone number, beside the one by address.
-- ---------------------------------------------------------------------------
alter table public.family_invites add column if not exists invitee_phone text;
alter table public.family_invites add column if not exists relationship text;
alter table public.family_invites add column if not exists share_level text;
alter table public.family_invites alter column invitee_email drop not null;

create unique index if not exists idx_family_invites_open_phone
    on public.family_invites (guardian_id, invitee_phone)
    where accepted_at is null and invitee_phone is not null;

create or replace function public.create_family_invite_by_phone(
    p_phone text,
    p_relationship text default null,
    p_level text default null
)
returns table (token uuid, code text, expires_at timestamptz)
language plpgsql
security definer
set search_path = 'public'
as $$
declare
    v_caller uuid := auth.uid();
    v_phone text := regexp_replace(coalesce(p_phone, ''), '[^0-9+]', '', 'g');
    v_level text := coalesce(nullif(trim(coalesce(p_level, '')), ''), 'checks');
    v_invite public.family_invites%rowtype;
    v_own text;
begin
    if v_caller is null then
        raise exception 'Sign in first.' using errcode = '28000';
    end if;
    if length(v_phone) < 8 then
        raise exception 'A phone number is required.' using errcode = '22023';
    end if;
    if v_level not in ('checks', 'alerts', 'location') then
        raise exception 'Unknown share level.' using errcode = '22023';
    end if;

    select regexp_replace(coalesce(phone, ''), '[^0-9+]', '', 'g') into v_own
      from public.profiles where id = v_caller;
    if v_own is not null and v_own = v_phone then
        raise exception 'You cannot invite your own account.' using errcode = '22023';
    end if;

    select * into v_invite
      from public.family_invites
     where guardian_id = v_caller and invitee_phone = v_phone and accepted_at is null
     limit 1;

    if found then
        -- The same invite comes back, with the level the guardian chose then.
        return query select v_invite.token, v_invite.code, v_invite.expires_at;
        return;
    end if;

    insert into public.family_invites (guardian_id, invitee_phone, relationship, share_level, code)
    values (
        v_caller, v_phone,
        nullif(trim(coalesce(p_relationship, '')), ''),
        v_level,
        -- Eight characters, the length production mints and the one the
        -- security review raised the six-character codes to. A re-run of this
        -- file must not put the shorter code back.
        upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8))
    )
    returning * into v_invite;

    return query select v_invite.token, v_invite.code, v_invite.expires_at;
end;
$$;

revoke all on function public.create_family_invite_by_phone(text, text, text) from public, anon;
grant execute on function public.create_family_invite_by_phone(text, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Accepting an invite carries the level the guardian chose onto the person's
-- own profile. A trigger rather than a rewritten function: accept_family_invite
-- owns its own body, and this file must not guess at it.
-- ---------------------------------------------------------------------------
create or replace function public.apply_invite_level()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    if new.accepted_at is not null and new.accepted_by is not null
       and (old.accepted_at is null or old.accepted_at is distinct from new.accepted_at) then
        update public.profiles
           set guardian_id = coalesce(guardian_id, new.guardian_id),
               share_level = coalesce(new.share_level, share_level)
         where id = new.accepted_by;
    end if;
    return new;
end;
$$;

drop trigger if exists tr_family_invite_level on public.family_invites;
create trigger tr_family_invite_level
    after update of accepted_at on public.family_invites
    for each row execute function public.apply_invite_level();

-- ---------------------------------------------------------------------------
-- raise_sos learns the level: a location is recorded only when the person chose
-- to share one in an emergency.
-- ---------------------------------------------------------------------------
create or replace function public.raise_sos(
    p_lat double precision default null,
    p_lng double precision default null,
    p_accuracy double precision default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_uid uuid := auth.uid();
    v_guardian uuid;
    v_name text;
    v_level text;
    v_alert uuid;
    v_has_location boolean;
begin
    if v_uid is null then
        raise exception 'not authenticated' using errcode = '28000';
    end if;

    select p.guardian_id,
           coalesce(nullif(trim(p.full_name), ''), 'Someone in your circle'),
           coalesce(p.share_level, 'checks')
      into v_guardian, v_name, v_level
      from public.profiles p
     where p.id = v_uid;

    if v_guardian is null then
        return jsonb_build_object('ok', false, 'reason', 'no-circle');
    end if;

    v_has_location := v_level = 'location'
        and p_lat is not null and p_lng is not null
        and abs(p_lat) <= 90 and abs(p_lng) <= 180;

    insert into public.family_alerts (
        senior_id, guardian_id, alert_type, message, is_read,
        location_lat, location_lng, location_accuracy, location_at
    ) values (
        v_uid, v_guardian, 'sos_manual', v_name || ' pressed SOS.', false,
        case when v_has_location then p_lat end,
        case when v_has_location then p_lng end,
        case when v_has_location then p_accuracy end,
        case when v_has_location then now() end
    )
    returning id into v_alert;

    return jsonb_build_object('ok', true, 'alert_id', v_alert, 'guardian_id', v_guardian, 'level', v_level);
end;
$$;

revoke all on function public.raise_sos(double precision, double precision, double precision) from public, anon;
grant execute on function public.raise_sos(double precision, double precision, double precision) to authenticated;

-- ---------------------------------------------------------------------------
-- Proof, in the SQL editor, writing nothing:
--
--   begin;
--   set local role authenticated;
--   select set_config('request.jwt.claims', '{"sub":"<an account with a guardian>"}', true);
--   select public.raise_sos(33.5731, -7.5898, 12);
--   rollback;
--
-- With share_level 'checks' the returned row has null location columns; with
-- 'location' it has the coordinates.
-- ---------------------------------------------------------------------------
