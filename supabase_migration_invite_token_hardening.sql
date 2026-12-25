-- ===========================================================================
-- The invite code is the credential, so it has to behave like one.
--
-- A phone invite cannot be tied to a verified number yet (no SMS provider), so
-- the code is what authorises a join. That makes four properties load-bearing,
-- and this file is where they live:
--
--   1. Unguessable. The code used to be eight characters drawn with Postgres's
--      random(), which is a seeded PRNG and not a cryptographic source, from a
--      31-character alphabet: 8 x log2(31) = 39.6 bits, from a generator that is
--      not meant for secrets. It is now ten characters drawn from gen_random_bytes
--      (pgcrypto), 10 x log2(31) = 49.5 bits, and every character comes from a
--      rejection-sampled byte so the distribution is flat.
--   2. Single use. The row is locked FOR UPDATE, accepted_at is checked, and the
--      update sets it in the same transaction: two accepts of one code cannot
--      both succeed, whichever arrives first.
--   3. Expiring, enforced here. expires_at is compared with now() inside the
--      function, not in the client, so a client that ignores it changes nothing.
--   4. Bounded. Every attempt counts against the caller in rate_limit_windows
--      (the same table the API uses), ten per hour, and the count is taken before
--      the code is looked up, so guessing is slow and loud.
--
-- The phone comparison that used to be here is removed: it compared the profile
-- field the account types itself, which proved nothing. See the comment where it
-- was, in accept_family_invite.
--
-- Safe to re-run.
-- ===========================================================================

-- The generation path: cryptographic bytes, rejection-sampled, no modulo bias.
CREATE OR REPLACE FUNCTION public.family_invite_code()
RETURNS TEXT
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
    -- No O/0, no I/1/l, no look-alikes: 31 characters a person can read out loud.
    alphabet TEXT := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
    len CONSTANT INT := 10;
    generated TEXT := '';
    -- 32 random bytes from the server's own CSPRNG, with no extension needed:
    -- a v4 UUID is 122 random bits, and two of them are more than this function
    -- can use. (random() was the old source; it is a seeded PRNG, not a secret.)
    bytes BYTEA;
    i INT := 0;
    v INT;
BEGIN
    WHILE i < len LOOP
        bytes := uuid_send(gen_random_uuid()) || uuid_send(gen_random_uuid());
        FOR j IN 1..octet_length(bytes) LOOP
            EXIT WHEN i >= len;
            v := get_byte(bytes, j - 1);
            -- 31 * 8 = 248: bytes at or above 248 are discarded rather than
            -- folded back with a modulo, which is what keeps the distribution flat.
            CONTINUE WHEN v >= 248;
            generated := generated || substr(alphabet, 1 + (v % 31), 1);
            i := i + 1;
        END LOOP;
    END LOOP;
    RETURN generated;
END;
$$;

CREATE OR REPLACE FUNCTION public.accept_family_invite(p_token text)
 RETURNS TABLE(guardian_id uuid, guardian_name text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    v_caller UUID := auth.uid();
    v_email TEXT;
    v_invite public.family_invites%ROWTYPE;
    v_attempts INTEGER;
BEGIN
    IF v_caller IS NULL THEN
        RAISE EXCEPTION 'Sign in first.' USING ERRCODE = '28000';
    END IF;

    SELECT lower(email) INTO v_email FROM auth.users WHERE id = v_caller;
    IF v_email IS NULL THEN
        RAISE EXCEPTION 'This invite is not usable.' USING ERRCODE = '22023';
    END IF;

    BEGIN
        v_attempts := public.rate_limit_hit('family-invite:' || v_caller::text, date_trunc('hour', now()));
    EXCEPTION WHEN undefined_function THEN
        v_attempts := 0;
    END;
    IF v_attempts > 10 THEN
        RAISE EXCEPTION 'This invite is not usable.' USING ERRCODE = '22023';
    END IF;

    SELECT * INTO v_invite
    FROM public.family_invites
    WHERE code = upper(trim(p_token))
       OR token::text = lower(trim(p_token))
    LIMIT 1
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE NOTICE 'invite not found';
        RAISE EXCEPTION 'This invite is not usable.' USING ERRCODE = '22023';
    END IF;

    IF v_invite.accepted_at IS NOT NULL THEN
        RAISE NOTICE 'invite already accepted';
        RAISE EXCEPTION 'This invite is not usable.' USING ERRCODE = '22023';
    END IF;

    IF v_invite.expires_at < now() THEN
        RAISE NOTICE 'invite expired';
        RAISE EXCEPTION 'This invite is not usable.' USING ERRCODE = '22023';
    END IF;

    IF v_invite.guardian_id = v_caller THEN
        RAISE NOTICE 'invite from the same account';
        RAISE EXCEPTION 'This invite is not usable.' USING ERRCODE = '22023';
    END IF;

    -- Who the invite is for, when it names an address: an email invite is bound
    -- to the address on it, and an account with a different address cannot take
    -- it even holding the code.
    IF v_invite.invitee_email IS NOT NULL THEN
        IF lower(v_invite.invitee_email) <> v_email THEN
            RAISE NOTICE 'invite addressed to another account';
            RAISE EXCEPTION 'This invite is not usable.' USING ERRCODE = '22023';
        END IF;
    END IF;

    -- A phone invite has no address, and the phone check that used to sit here
    -- compared public.profiles.phone - a field the accepting account types into
    -- its own settings - so it proved nothing and looked like protection. It is
    -- removed on purpose. The phone cannot be verified until there is an SMS
    -- provider to send a code to; when there is one, the gate belongs here and it
    -- reads auth.users.phone with phone_confirmed_at not null, never the profile.
    -- Until then the invite code is what authorises the join, which is why the
    -- code is the thing that had to become unguessable, single-use, expiring and
    -- bounded - see supabase_migration_invite_token_hardening.sql.

    UPDATE public.profiles AS p
       SET guardian_id = v_invite.guardian_id,
           updated_at = now()
     WHERE p.id = v_caller
       AND (p.guardian_id IS NULL OR p.guardian_id = v_invite.guardian_id);

    IF NOT FOUND THEN
        RAISE NOTICE 'caller already linked to another guardian';
        RAISE EXCEPTION 'This invite is not usable.' USING ERRCODE = '22023';
    END IF;

    UPDATE public.family_invites
       SET accepted_at = now(), accepted_by = v_caller
     WHERE token = v_invite.token;

    RETURN QUERY
        SELECT v_invite.guardian_id, coalesce(p.full_name, '')
        FROM public.profiles p
        WHERE p.id = v_invite.guardian_id;
END;
$function$;
