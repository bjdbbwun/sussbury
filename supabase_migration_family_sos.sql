-- ---------------------------------------------------------------------------
-- SOS: the button that has to work when nobody is looking at the app
--
-- The screen used to write the alert row itself. The row appeared in the
-- guardian's list, and the guardian found it the next time they opened the app
-- - which is exactly the moment an SOS cannot wait for. The alert now goes
-- through the server, which writes the row and rings the guardian's devices in
-- one act.
--
-- The write itself lives here, in the database, so the caller cannot choose who
-- the alert is about or who it goes to: the identity comes from auth.uid() and
-- the circle from the caller's own profile.
--
-- Additive only: nothing is dropped, nothing is rewritten. Safe to re-run.
-- ---------------------------------------------------------------------------

-- Where the person was when they pressed it. Null when they refused the
-- permission or the fix did not arrive: an SOS without a location is still an
-- SOS, and refusing to record it would be the one failure that matters.
alter table public.family_alerts add column if not exists location_lat double precision;
alter table public.family_alerts add column if not exists location_lng double precision;
alter table public.family_alerts add column if not exists location_accuracy double precision;
alter table public.family_alerts add column if not exists location_at timestamptz;

create index if not exists family_alerts_location_at_idx
    on public.family_alerts (location_at)
    where location_at is not null;

-- ---------------------------------------------------------------------------
-- The one door an SOS goes through.
--
-- security definer, an empty search_path, and every identifier taken from
-- auth.uid() or from the caller's own profile row. The caller passes a
-- location and nothing else: it cannot name the guardian, the senior, the
-- alert type or the text.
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
    v_alert uuid;
    v_has_location boolean;
begin
    if v_uid is null then
        raise exception 'not authenticated' using errcode = '28000';
    end if;

    select p.guardian_id, coalesce(nullif(trim(p.full_name), ''), 'Someone in your circle')
      into v_guardian, v_name
      from public.profiles p
     where p.id = v_uid;

    if v_guardian is null then
        return jsonb_build_object('ok', false, 'reason', 'no-circle');
    end if;

    -- A coordinate outside the planet is not a location.
    v_has_location := p_lat is not null and p_lng is not null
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

    return jsonb_build_object('ok', true, 'alert_id', v_alert, 'guardian_id', v_guardian);
end;
$$;

revoke all on function public.raise_sos(double precision, double precision, double precision) from public;
revoke all on function public.raise_sos(double precision, double precision, double precision) from anon;
grant execute on function public.raise_sos(double precision, double precision, double precision) to authenticated;

-- ---------------------------------------------------------------------------
-- What this proves, in the SQL editor, without writing anything:
--
--   begin;
--   set local role authenticated;
--   select set_config('request.jwt.claims', '{"sub":"<an account with a guardian>"}', true);
--   select public.raise_sos(33.5731, -7.5898, 12);
--   rollback;
--
-- Expect a jsonb object with ok true, an alert id and the guardian id. The row
-- it wrote is inside the transaction and disappears with the rollback.
-- ---------------------------------------------------------------------------
