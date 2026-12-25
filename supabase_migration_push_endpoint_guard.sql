-- ===========================================================================
-- A push endpoint must be a push service, and the row must be the caller's.
--
-- The route checks both, but the table is reachable from the client: the policy
-- on push_subscriptions lets a signed-in account write its own row, and the row
-- carries an endpoint. Without this trigger an account could point its row at a
-- server it runs and receive a family alert there - the alert names a person and
-- says what a scan found - or point it at a real service address that is not a
-- device it holds.
--
-- Safe to re-run.
-- ===========================================================================

CREATE OR REPLACE FUNCTION public.push_subscription_guard()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_host TEXT;
    v_url  TEXT := lower(coalesce(NEW.endpoint, ''));
BEGIN
    IF v_url !~ '^https://' OR length(v_url) > 1000 THEN
        RAISE EXCEPTION 'A push endpoint must be an https URL.' USING ERRCODE = '22023';
    END IF;

    -- The host, without the scheme, the credentials or the path.
    v_host := split_part(split_part(substring(v_url from '^https://([^/]+)'), '@', 2), ':', 1);
    IF v_host = '' THEN
        v_host := split_part(substring(v_url from '^https://([^/]+)'), ':', 1);
    END IF;
    -- An endpoint with no host at all - https:///x, https:// - leaves the
    -- substring NULL, and every comparison below is then NULL rather than false,
    -- so the allowlist is skipped and the row lands. It was measured live: the
    -- trigger accepted https:///x. An empty host is a host that is on no list.
    v_host := coalesce(v_host, '');
    IF v_host = '' THEN
        RAISE EXCEPTION 'A push endpoint must name a host.' USING ERRCODE = '22023';
    END IF;

    -- The services a browser's push implementation actually uses. A subdomain is
    -- allowed because several of them hand out per-region names.
    IF NOT (
        v_host = 'fcm.googleapis.com'
        OR v_host = 'android.googleapis.com'
        OR v_host = 'updates.push.services.mozilla.com'
        OR v_host = 'push.services.mozilla.com'
        OR v_host = 'web.push.apple.com'
        OR v_host = 'wns.windows.com'
        OR v_host = 'notify.windows.com'
        OR v_host LIKE '%.notify.windows.com'
        OR v_host LIKE '%.push.apple.com'
        OR v_host LIKE '%.push.services.mozilla.com'
    ) THEN
        RAISE EXCEPTION 'That endpoint is not a push service.' USING ERRCODE = '22023';
    END IF;

    -- A signed-in caller writes only their own row. The service role (the API)
    -- has no auth.uid() and is left alone: it is the server that decides which
    -- account a device belongs to, after checking the endpoint is unclaimed.
    IF auth.uid() IS NOT NULL AND NEW.user_id IS DISTINCT FROM auth.uid() THEN
        RAISE EXCEPTION 'A subscription row belongs to the account that wrote it.' USING ERRCODE = '42501';
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS push_subscriptions_guard ON public.push_subscriptions;
CREATE TRIGGER push_subscriptions_guard
    BEFORE INSERT OR UPDATE ON public.push_subscriptions
    FOR EACH ROW EXECUTE FUNCTION public.push_subscription_guard();
