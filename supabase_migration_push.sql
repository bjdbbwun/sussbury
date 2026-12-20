-- Push subscriptions, and a phone number for the guardian who wants an SMS.
--
-- Safe to re-run.
--
-- The family alert used to stop at a row in family_alerts: a guardian who never
-- opened the app never heard about it. A subscription row is what lets the
-- server reach that guardian's own device, and it is the device that is stored,
-- not the person: an endpoint, its two keys, and when it was last seen.

CREATE TABLE IF NOT EXISTS public.push_subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    endpoint TEXT NOT NULL UNIQUE,
    p256dh TEXT NOT NULL,
    auth TEXT NOT NULL,
    user_agent TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user ON public.push_subscriptions (user_id);

ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;

-- A person reads and writes only their own subscriptions. The server uses the
-- service role and is not affected by this.
DROP POLICY IF EXISTS "Own push subscriptions" ON public.push_subscriptions;
CREATE POLICY "Own push subscriptions" ON public.push_subscriptions
    FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Where an SMS would go, when a provider is switched on. Null means the person
-- never gave a number, and the SMS path simply does not run for them.
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS phone TEXT;
