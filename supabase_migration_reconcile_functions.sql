-- ---------------------------------------------------------------------------
-- Reconcile the database with the live project, 25 Dec 2026
--
-- The live project had drifted ahead of the repository: 20 functions the app
-- calls every day existed only in the database, created by hand in the SQL
-- editor or on a branch that was never merged. A restore from this repo alone
-- produced an app that could not scan anything.
--
-- This file is the live state, read out of pg_proc on 2026-12-25, not a
-- reconstruction from memory. Every function below is `create or replace`, so
-- running it on the live database changes nothing, and running it on an empty
-- one builds what the app needs. Where an earlier migration defines the same
-- function differently, this file is what the app has actually been running:
-- treat it as the definition that wins.
--
-- Run this AFTER the tables exist. Order inside the file is for reading, not
-- for Postgres: plpgsql bodies are not resolved at creation time.
--
-- Safe to re-run.
-- ---------------------------------------------------------------------------


-- process_scan(uuid)
-- The scan pipeline: one scan in, verdict, evidence, incident, notification and
-- audit row out. This is the function the whole product runs on.
CREATE OR REPLACE FUNCTION public.process_scan(p_scan_id uuid)
 RETURNS TABLE(risk_score integer, risk_level text, incident_id uuid, notification_id uuid)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_user_id uuid;
    v_threat_type text;

    v_risk_score integer;
    v_risk_level text;
    v_incident_id uuid;
    v_notification_id uuid;

    v_processing_failed boolean := false;
    v_processing_error text;
BEGIN
    IF p_scan_id IS NULL THEN
        RAISE EXCEPTION 'Scan ID cannot be null.';
    END IF;

    -- التأكد من وجود Scan وقفلها أثناء المعالجة
    SELECT
        sh.user_id,
        sh.threat_type
    INTO
        v_user_id,
        v_threat_type
    FROM public.scan_history AS sh
    WHERE sh.id = p_scan_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Scan not found: %', p_scan_id;
    END IF;

    -- بداية المعالجة
    UPDATE public.scan_history
    SET
        processing_status = 'processing',
        processed_at = NULL,
        processing_error = NULL
    WHERE id = p_scan_id;

    -- Subtransaction: أي خطأ هنا كيتراجع بوحدو
    BEGIN
        SELECT
            sh.risk_score,
            sh.risk_level
        INTO
            v_risk_score,
            v_risk_level
        FROM public.scan_history AS sh
        WHERE sh.id = p_scan_id;

        -- The API computes the score and level from its own signals and writes
        -- them before calling this function. Keep whatever it wrote and only
        -- fall back to the rule tables for a value it left null, so a scan the
        -- API scored 80 is never rewritten to 0 by the rule mapping.
        IF v_risk_score IS NULL THEN
            v_risk_score := public.calculate_risk_score(p_scan_id);
        END IF;

        IF v_risk_level IS NULL THEN
            v_risk_level := public.determine_risk_level(p_scan_id);
        END IF;

        IF v_risk_level IS NULL THEN
            RAISE EXCEPTION
                'Risk calculation failed for scan: %',
                p_scan_id;
        END IF;

        IF v_risk_level IN ('high', 'critical') THEN
            v_incident_id :=
                public.create_incident(p_scan_id);

            IF v_incident_id IS NULL THEN
                RAISE EXCEPTION
                    'Incident creation failed for scan: %',
                    p_scan_id;
            END IF;

            IF v_user_id IS NOT NULL THEN
                v_notification_id :=
                    public.create_notification(
                        p_user_id => v_user_id,
                        p_title =>
                            INITCAP(v_risk_level) ||
                            '-risk security incident',
                        p_message =>
                            FORMAT(
                                'A %s scan was classified as %s risk. Incident ID: %s',
                                COALESCE(v_threat_type, 'unknown'),
                                v_risk_level,
                                v_incident_id
                            ),
                        p_type => 'security_alert',
                        p_incident_id => v_incident_id
                    );
            END IF;
        END IF;

        UPDATE public.scan_history
        SET
            processing_status = 'completed',
            processed_at = clock_timestamp(),
            processing_error = NULL
        WHERE id = p_scan_id;

        PERFORM public.write_audit_log(
            p_user_id => v_user_id,
            p_action => 'scan_processed',
            p_resource => 'scan_history',
            p_resource_id => p_scan_id,
            p_success => true
        );

    EXCEPTION
        WHEN OTHERS THEN
            v_processing_failed := true;
            v_processing_error :=
                LEFT(SQLSTATE || ': ' || SQLERRM, 1000);
    END;

    -- تسجيل الفشل خارج الـ Subtransaction
    IF v_processing_failed THEN
        UPDATE public.scan_history
        SET
            processing_status = 'failed',
            processed_at = clock_timestamp(),
            processing_error = v_processing_error
        WHERE id = p_scan_id;

        -- ما نخليوش خطأ فالـ Audit يمحي حالة failed
        BEGIN
            PERFORM public.write_audit_log(
                p_user_id => v_user_id,
                p_action => 'scan_processing_failed',
                p_resource => 'scan_history',
                p_resource_id => p_scan_id,
                p_success => false
            );
        EXCEPTION
            WHEN OTHERS THEN
                NULL;
        END;

        RETURN QUERY
        SELECT
            NULL::integer,
            NULL::text,
            NULL::uuid,
            NULL::uuid;

        RETURN;
    END IF;

    RETURN QUERY
    SELECT
        v_risk_score,
        v_risk_level,
        v_incident_id,
        v_notification_id;
END;
$function$;
revoke all on function public.process_scan(uuid) from public, anon, authenticated;
grant execute on function public.process_scan(uuid) to service_role;

-- calculate_risk_score(uuid)
CREATE OR REPLACE FUNCTION public.calculate_risk_score(p_scan_id uuid)
 RETURNS integer
 LANGUAGE plpgsql
AS $function$
DECLARE
    v_score integer := 0;
BEGIN

    SELECT COALESCE(SUM(rr.score), 0)
    INTO v_score
    FROM scan_evidence se
    JOIN risk_rule_mapping rrm
        ON se.evidence_type = rrm.evidence_type
       AND se.evidence_value = rrm.evidence_value
    JOIN risk_rules rr
        ON rr.rule_key = rrm.rule_key
    WHERE se.scan_id = p_scan_id
      AND rr.enabled = true;

    UPDATE scan_history
    SET risk_score = v_score
    WHERE id = p_scan_id;

    RETURN v_score;

END;
$function$;
revoke all on function public.calculate_risk_score(uuid) from public, anon, authenticated;
grant execute on function public.calculate_risk_score(uuid) to service_role;

-- create_incident(uuid)
CREATE OR REPLACE FUNCTION public.create_incident(p_scan_id uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_user_id uuid;
    v_threat_type text;
    v_explanation text;
    v_risk_level text;
    v_incident_id uuid;
BEGIN
    -- 1. قراءة وفحص الـ Scan
    SELECT
        user_id,
        threat_type,
        explanation,
        risk_level
    INTO
        v_user_id,
        v_threat_type,
        v_explanation,
        v_risk_level
    FROM public.scan_history
    WHERE id = p_scan_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Scan not found: %', p_scan_id;
    END IF;

    IF v_risk_level IS NULL THEN
        RAISE EXCEPTION 'Risk level is missing for scan: %', p_scan_id;
    END IF;

    -- 2. لا Incident للـ low أو medium
    IF v_risk_level NOT IN ('high', 'critical') THEN
        RETURN NULL;
    END IF;

    -- 3. إنشاء Incident مع منع التكرار
    INSERT INTO public.incident_cases (
        title,
        description,
        severity,
        status,
        user_id,
        related_scan
    )
    VALUES (
        'Security Incident - ' || COALESCE(v_threat_type, 'unknown'),
        COALESCE(
            v_explanation,
            'Automatically created from scan risk assessment.'
        ),
        v_risk_level,
        'open',
        v_user_id,
        p_scan_id
    )
    ON CONFLICT (related_scan) DO NOTHING
    RETURNING id INTO v_incident_id;

    -- إذا كان Incident موجوداً من قبل، رجّع نفس ID
    IF v_incident_id IS NULL THEN
        SELECT id
        INTO v_incident_id
        FROM public.incident_cases
        WHERE related_scan = p_scan_id;

        IF v_incident_id IS NULL THEN
            RAISE EXCEPTION 'Unable to create or retrieve incident for scan: %',
                p_scan_id;
        END IF;

        RETURN v_incident_id;
    END IF;

    -- 4. Audit Log غير عند الإنشاء الجديد
    PERFORM public.write_audit_log(
        v_user_id,
        'incident_created',
        'incident_cases',
        v_incident_id
    );

    RETURN v_incident_id;
END;
$function$;
revoke all on function public.create_incident(uuid) from public, anon, authenticated;
grant execute on function public.create_incident(uuid) to service_role;

-- create_incident_if_needed()
CREATE OR REPLACE FUNCTION public.create_incident_if_needed()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN

    IF NEW.risk_level IN ('high', 'critical') THEN

        INSERT INTO incident_cases (
            title,
            description,
            severity,
            status,
            user_id,
            related_scan
        )
        VALUES (
            CONCAT('Security Incident - ', NEW.threat_type),
            NEW.explanation,
            NEW.risk_level,
            'open',
            NEW.user_id,
            NEW.id
        );

    END IF;

    RETURN NEW;

END;
$function$;
revoke all on function public.create_incident_if_needed() from public, anon, authenticated;
grant execute on function public.create_incident_if_needed() to service_role;

-- create_notification(uuid,text,text,text,uuid)
CREATE OR REPLACE FUNCTION public.create_notification(p_user_id uuid, p_title text, p_message text, p_type text, p_incident_id uuid DEFAULT NULL::uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_notification_id uuid;
    v_incident_user_id uuid;
BEGIN
    -- فحص المستخدم
    IF p_user_id IS NULL THEN
        RAISE EXCEPTION 'User ID cannot be null.';
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM public.profiles
        WHERE id = p_user_id
    ) THEN
        RAISE EXCEPTION 'Profile not found for user: %', p_user_id;
    END IF;

    -- فحص محتوى Notification
    IF NULLIF(BTRIM(p_title), '') IS NULL THEN
        RAISE EXCEPTION 'Notification title cannot be empty.';
    END IF;

    IF NULLIF(BTRIM(p_message), '') IS NULL THEN
        RAISE EXCEPTION 'Notification message cannot be empty.';
    END IF;

    IF NULLIF(BTRIM(p_type), '') IS NULL THEN
        RAISE EXCEPTION 'Notification type cannot be empty.';
    END IF;

    -- فحص Incident وربطه بنفس المستخدم
    IF p_incident_id IS NOT NULL THEN
        SELECT user_id
        INTO v_incident_user_id
        FROM public.incident_cases
        WHERE id = p_incident_id;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Incident not found: %', p_incident_id;
        END IF;

        IF v_incident_user_id IS DISTINCT FROM p_user_id THEN
            RAISE EXCEPTION
                'Incident % does not belong to user %.',
                p_incident_id,
                p_user_id;
        END IF;
    END IF;

    -- الإنشاء مع منع التكرار لنفس Incident
    INSERT INTO public.notifications (
        user_id,
        title,
        message,
        type,
        is_read,
        incident_id
    )
    VALUES (
        p_user_id,
        BTRIM(p_title),
        BTRIM(p_message),
        LOWER(BTRIM(p_type)),
        false,
        p_incident_id
    )
    ON CONFLICT (incident_id)
    WHERE incident_id IS NOT NULL
    DO NOTHING
    RETURNING id INTO v_notification_id;

    -- إذا كانت موجودة، رجع نفس ID
    IF v_notification_id IS NULL
       AND p_incident_id IS NOT NULL THEN

        SELECT id
        INTO v_notification_id
        FROM public.notifications
        WHERE incident_id = p_incident_id;

        IF v_notification_id IS NULL THEN
            RAISE EXCEPTION
                'Unable to create or retrieve notification for incident: %',
                p_incident_id;
        END IF;

        RETURN v_notification_id;
    END IF;

    IF v_notification_id IS NULL THEN
        RAISE EXCEPTION 'Unable to create notification.';
    END IF;

    -- Audit غير عند الإنشاء الجديد
    PERFORM public.write_audit_log(
        p_user_id,
        'notification_created',
        'notifications',
        v_notification_id
    );

    RETURN v_notification_id;
END;
$function$;
revoke all on function public.create_notification(uuid,text,text,text,uuid) from public, anon, authenticated;
grant execute on function public.create_notification(uuid,text,text,text,uuid) to service_role;

-- determine_risk_level(uuid)
CREATE OR REPLACE FUNCTION public.determine_risk_level(p_scan_id uuid)
 RETURNS text
 LANGUAGE plpgsql
AS $function$
DECLARE
    v_score integer;
    v_level text;
BEGIN

    -- الحصول على الـ Risk Score
    SELECT risk_score
    INTO v_score
    FROM scan_history
    WHERE id = p_scan_id;

    IF v_score IS NULL THEN
        RAISE EXCEPTION 'Risk score is NULL for scan %', p_scan_id;
    END IF;

    -- تحديد المستوى حسب الجدول
    SELECT risk_level
    INTO v_level
    FROM risk_level_rules
    WHERE v_score BETWEEN min_score AND max_score
    LIMIT 1;

    IF v_level IS NULL THEN
        RAISE EXCEPTION 'No risk level found for score %', v_score;
    END IF;

    -- تحديث scan_history
    UPDATE scan_history
    SET risk_level = v_level
    WHERE id = p_scan_id;

    RETURN v_level;

END;
$function$;
revoke all on function public.determine_risk_level(uuid) from public, anon, authenticated;
grant execute on function public.determine_risk_level(uuid) to service_role;

-- record_scan_evidence(uuid,text,text,text,text,text,integer,text)
CREATE OR REPLACE FUNCTION public.record_scan_evidence(p_scan_id uuid, p_evidence_type text, p_evidence_title text, p_evidence_value text, p_source text, p_verification_status text, p_confidence integer, p_forensic_layer text)
 RETURNS uuid
 LANGUAGE plpgsql
AS $function$
DECLARE
    v_evidence_id uuid;
BEGIN

    -- التحقق من وجود الـ Scan
    IF NOT EXISTS (
        SELECT 1
        FROM scan_history
        WHERE id = p_scan_id
    ) THEN
        RAISE EXCEPTION 'Scan % does not exist.', p_scan_id;
    END IF;

    INSERT INTO scan_evidence (
        scan_id,
        evidence_type,
        evidence_title,
        evidence_value,
        source,
        verification_status,
        confidence,
        forensic_layer
    )
    VALUES (
        p_scan_id,
        p_evidence_type,
        p_evidence_title,
        p_evidence_value,
        p_source,
        p_verification_status,
        p_confidence,
        p_forensic_layer
    )
    RETURNING id INTO v_evidence_id;

    RETURN v_evidence_id;

END;
$function$;
revoke all on function public.record_scan_evidence(uuid,text,text,text,text,text,integer,text) from public, anon, authenticated;
grant execute on function public.record_scan_evidence(uuid,text,text,text,text,text,integer,text) to service_role;

-- should_create_incident(uuid)
CREATE OR REPLACE FUNCTION public.should_create_incident(p_scan_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
AS $function$
DECLARE
    v_level text;
BEGIN

    SELECT risk_level
    INTO v_level
    FROM scan_history
    WHERE id = p_scan_id;

    RETURN v_level IN ('high', 'critical');

END;
$function$;
revoke all on function public.should_create_incident(uuid) from public, anon, authenticated;
grant execute on function public.should_create_incident(uuid) to service_role;

-- update_scan_risk(uuid)
CREATE OR REPLACE FUNCTION public.update_scan_risk(p_scan_id uuid)
 RETURNS TABLE(risk_score integer, risk_level text)
 LANGUAGE plpgsql
AS $function$
DECLARE
    v_score integer;
    v_level text;
BEGIN

    -- حساب النقاط
    v_score := calculate_risk_score(p_scan_id);

    -- تحديد المستوى
    v_level := determine_risk_level(p_scan_id);

    RETURN QUERY
    SELECT
        v_score,
        v_level;

END;
$function$;
revoke all on function public.update_scan_risk(uuid) from public, anon, authenticated;
grant execute on function public.update_scan_risk(uuid) to service_role;

-- write_audit_log(uuid,text,text,uuid,inet,text,boolean)
CREATE OR REPLACE FUNCTION public.write_audit_log(p_user_id uuid, p_action text, p_resource text, p_resource_id uuid, p_ip_address inet DEFAULT NULL::inet, p_user_agent text DEFAULT NULL::text, p_success boolean DEFAULT true)
 RETURNS uuid
 LANGUAGE plpgsql
AS $function$
DECLARE
    v_audit_id uuid;
BEGIN

    -- Validate required action
    IF p_action IS NULL OR trim(p_action) = '' THEN
        RAISE EXCEPTION 'Action cannot be empty.';
    END IF;

    INSERT INTO audit_logs (
        user_id,
        action,
        resource,
        resource_id,
        ip_address,
        user_agent,
        success
    )
    VALUES (
        p_user_id,
        lower(trim(p_action)),
        p_resource,
        p_resource_id,
        p_ip_address,
        p_user_agent,
        p_success
    )
    RETURNING id INTO v_audit_id;

    RETURN v_audit_id;

END;
$function$;
revoke all on function public.write_audit_log(uuid,text,text,uuid,inet,text,boolean) from public, anon, authenticated;
grant execute on function public.write_audit_log(uuid,text,text,uuid,inet,text,boolean) to service_role;

-- accept_family_invite(text)
CREATE OR REPLACE FUNCTION public.accept_family_invite(p_token text)
 RETURNS TABLE(guardian_id uuid, guardian_name text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    v_caller UUID := auth.uid();
    v_email TEXT;
    v_phone TEXT;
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

    -- Who the invite is for. An email invite is bound to the address on it.
    -- A phone invite has no email, so the code alone used to be enough for
    -- anybody who had it; the account accepting must now be the one holding
    -- that phone number.
    IF v_invite.invitee_email IS NOT NULL THEN
        IF lower(v_invite.invitee_email) <> v_email THEN
            RAISE NOTICE 'invite addressed to another account';
            RAISE EXCEPTION 'This invite is not usable.' USING ERRCODE = '22023';
        END IF;
    ELSE
        SELECT nullif(regexp_replace(coalesce(phone, ''), '[^0-9+]', '', 'g'), '')
          INTO v_phone
          FROM public.profiles
         WHERE id = v_caller;
        IF v_invite.invitee_phone IS NULL
           OR v_phone IS NULL
           OR v_phone <> regexp_replace(v_invite.invitee_phone, '[^0-9+]', '', 'g') THEN
            RAISE NOTICE 'phone invite: accepting account does not hold the invited number';
            RAISE EXCEPTION 'This invite is not usable. Add the phone number it was sent to in your settings, then try again.' USING ERRCODE = '22023';
        END IF;
    END IF;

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
revoke all on function public.accept_family_invite(text) from public, anon, authenticated;
grant execute on function public.accept_family_invite(text) to authenticated, service_role;

-- ai_judge_prune(integer)
CREATE OR REPLACE FUNCTION public.ai_judge_prune(p_days integer DEFAULT 30)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
    removed integer;
begin
    delete from public.ai_judge_cache
    where created_at < now() - make_interval(days => greatest(p_days, 1));
    get diagnostics removed = row_count;
    return removed;
end;
$function$;
revoke all on function public.ai_judge_prune(integer) from public, anon, authenticated;
grant execute on function public.ai_judge_prune(integer) to service_role;

-- ai_judge_take(text,integer)
CREATE OR REPLACE FUNCTION public.ai_judge_take(p_scope text, p_limit integer)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
$function$;
revoke all on function public.ai_judge_take(text,integer) from public, anon, authenticated;
grant execute on function public.ai_judge_take(text,integer) to service_role;

-- apply_invite_level()
CREATE OR REPLACE FUNCTION public.apply_invite_level()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$;
revoke all on function public.apply_invite_level() from public, anon, authenticated;
grant execute on function public.apply_invite_level() to authenticated, anon, service_role;
-- Live, this one is executable by PUBLIC: it is a trigger function, so there is
-- no way to call it directly.
grant execute on function public.apply_invite_level() to public;

-- calculate_security_score(boolean,boolean,boolean,boolean,boolean,boolean,boolean,boolean)
CREATE OR REPLACE FUNCTION public.calculate_security_score(google_safe boolean, threat_match boolean, phishing boolean, malware boolean, typosquatting boolean, social_engineering boolean, suspicious_domain boolean, brand_impersonation boolean)
 RETURNS integer
 LANGUAGE plpgsql
AS $function$
DECLARE

    score integer := 0;

BEGIN

    IF google_safe THEN
        score := score + 35;
    END IF;

    IF threat_match THEN
        score := score + 25;
    END IF;

    IF phishing THEN
        score := score + 20;
    END IF;

    IF malware THEN
        score := score + 25;
    END IF;

    IF typosquatting THEN
        score := score + 15;
    END IF;

    IF social_engineering THEN
        score := score + 15;
    END IF;

    IF suspicious_domain THEN
        score := score + 10;
    END IF;

    IF brand_impersonation THEN
        score := score + 15;
    END IF;

    IF score > 100 THEN
        score := 100;
    END IF;

    RETURN score;

END;
$function$;
revoke all on function public.calculate_security_score(boolean,boolean,boolean,boolean,boolean,boolean,boolean,boolean) from public, anon, authenticated;
grant execute on function public.calculate_security_score(boolean,boolean,boolean,boolean,boolean,boolean,boolean,boolean) to service_role;

-- create_family_invite(text)
CREATE OR REPLACE FUNCTION public.create_family_invite(p_email text)
 RETURNS TABLE(token uuid, code text, expires_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    v_caller UUID := auth.uid();
    v_email TEXT := lower(trim(coalesce(p_email, '')));
    v_own TEXT;
    v_invite public.family_invites%ROWTYPE;
    attempt INT;
BEGIN
    IF v_caller IS NULL THEN
        RAISE EXCEPTION 'Sign in first.' USING ERRCODE = '28000';
    END IF;

    IF v_email = '' OR v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' THEN
        RAISE EXCEPTION 'An email address is required.' USING ERRCODE = '22023';
    END IF;

    SELECT lower(email) INTO v_own FROM auth.users WHERE id = v_caller;
    IF v_own IS NOT NULL AND v_own = v_email THEN
        RAISE EXCEPTION 'You cannot invite your own account.' USING ERRCODE = '22023';
    END IF;

    SELECT * INTO v_invite
    FROM public.family_invites
    WHERE guardian_id = v_caller AND lower(invitee_email) = v_email AND accepted_at IS NULL
    LIMIT 1;

    IF FOUND THEN
        -- The same invite comes back. Whether the address has an account, and
        -- whether it already accepted, is not something this call reports.
        RETURN QUERY SELECT v_invite.token, v_invite.code, v_invite.expires_at;
        RETURN;
    END IF;

    -- A six-character code can collide; the unique index is the judge, and the
    -- loop tries again rather than failing the guardian's tap.
    FOR attempt IN 1..8 LOOP
        BEGIN
            INSERT INTO public.family_invites (guardian_id, invitee_email, code)
            VALUES (v_caller, v_email, public.family_invite_code())
            RETURNING * INTO v_invite;
            EXIT;
        EXCEPTION WHEN unique_violation THEN
            IF attempt = 8 THEN RAISE; END IF;
        END;
    END LOOP;

    RETURN QUERY SELECT v_invite.token, v_invite.code, v_invite.expires_at;
END;
$function$;
revoke all on function public.create_family_invite(text) from public, anon, authenticated;
grant execute on function public.create_family_invite(text) to authenticated, service_role;

-- create_family_invite_by_phone(text,text,text)
CREATE OR REPLACE FUNCTION public.create_family_invite_by_phone(p_phone text, p_relationship text DEFAULT NULL::text, p_level text DEFAULT NULL::text)
 RETURNS TABLE(token uuid, code text, expires_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
        return query select v_invite.token, v_invite.code, v_invite.expires_at;
        return;
    end if;

    insert into public.family_invites (guardian_id, invitee_phone, relationship, share_level, code)
    values (
        v_caller, v_phone,
        nullif(trim(coalesce(p_relationship, '')), ''),
        v_level,
        upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8))
    )
    returning * into v_invite;

    return query select v_invite.token, v_invite.code, v_invite.expires_at;
end;
$function$;
revoke all on function public.create_family_invite_by_phone(text,text,text) from public, anon, authenticated;
grant execute on function public.create_family_invite_by_phone(text,text,text) to authenticated, service_role;

-- create_my_scan(text,text,text)
CREATE OR REPLACE FUNCTION public.create_my_scan(p_content_type text, p_content_preview text, p_language_detected text DEFAULT 'en'::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_user_id uuid;
    v_scan_id uuid;
    v_content_type text;
    v_content_preview text;
    v_language text;
BEGIN
    v_user_id := auth.uid();
    v_content_type := LOWER(BTRIM(p_content_type));
    v_content_preview := BTRIM(p_content_preview);
    v_language := LOWER(BTRIM(COALESCE(p_language_detected, 'en')));

    IF v_user_id IS NULL THEN
        RAISE EXCEPTION
            USING
                ERRCODE = '42501',
                MESSAGE = 'Authentication required.';
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM public.profiles
        WHERE id = v_user_id
    ) THEN
        RAISE EXCEPTION 'Profile not found for authenticated user.';
    END IF;

    IF v_content_type NOT IN (
        'url',
        'email',
        'phone',
        'crypto_wallet',
        'message'
    ) THEN
        RAISE EXCEPTION 'Invalid content type: %', v_content_type;
    END IF;

    IF NULLIF(v_content_preview, '') IS NULL THEN
        RAISE EXCEPTION 'Content preview cannot be empty.';
    END IF;

    IF CHAR_LENGTH(v_content_preview) > 2000 THEN
        RAISE EXCEPTION 'Content preview exceeds 2000 characters.';
    END IF;

    IF v_language NOT IN (
        'en',
        'ar',
        'fr',
        'es',
        'de',
        'nl'
    ) THEN
        RAISE EXCEPTION 'Unsupported language: %', v_language;
    END IF;

    v_scan_id := gen_random_uuid();

    INSERT INTO public.scan_history (
        id,
        user_id,
        content_type,
        content_preview,
        verdict,
        threat_type,
        risk_level,
        explanation,
        language_detected,
        risk_score,
        confidence_score,
        created_at
    )
    VALUES (
        v_scan_id,
        v_user_id,
        v_content_type,
        LEFT(v_content_preview, 500),
        'safe',
        'none',
        'low',
        'Pending security analysis.',
        v_language,
        0,
        0,
        NOW()
    );

    PERFORM public.write_audit_log(
        p_user_id => v_user_id,
        p_action => 'scan_created',
        p_resource => 'scan_history',
        p_resource_id => v_scan_id
    );

    RETURN v_scan_id;
END;
$function$;
revoke all on function public.create_my_scan(text,text,text) from public, anon, authenticated;
grant execute on function public.create_my_scan(text,text,text) to authenticated, service_role;

-- dashboard_owner(integer,text)
CREATE OR REPLACE FUNCTION public.dashboard_owner(p_days integer DEFAULT 14, p_brand text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  WITH span AS (
    SELECT (CURRENT_DATE - (GREATEST(LEAST(p_days, 90), 1) - 1))::date AS start_day
  ),
  branded AS (
    SELECT DISTINCT e.scan_id
    FROM public.scan_evidence e
    WHERE p_brand IS NOT NULL
      AND e.title = 'BRAND_IMPERSONATION'
      AND e.value IS NOT NULL
      AND e.value::jsonb ->> 'brand' = p_brand
  ),
  scoped AS (
    SELECT s.* FROM public.scan_history s
    WHERE s.created_at::date >= (SELECT start_day FROM span)
      AND (p_brand IS NULL OR s.id IN (SELECT scan_id FROM branded))
  ),
  daily AS (
    SELECT d::date AS day,
           count(s.id) FILTER (WHERE s.verdict = 'dangerous') AS dangerous,
           count(s.id) FILTER (WHERE s.verdict = 'suspicious') AS suspicious,
           count(s.id) FILTER (WHERE s.verdict = 'safe') AS safe,
           count(s.id) FILTER (WHERE s.verdict = 'unknown') AS unknown
    FROM generate_series((SELECT start_day FROM span), CURRENT_DATE, '1 day') d
    LEFT JOIN scoped s ON s.created_at::date = d::date
    GROUP BY 1
    ORDER BY 1
  ),
  brands AS (
    SELECT e.value::jsonb ->> 'brand' AS brand, count(*) AS n
    FROM public.scan_evidence e
    JOIN public.scan_history s ON s.id = e.scan_id
    WHERE e.title = 'BRAND_IMPERSONATION'
      AND s.created_at >= now() - interval '7 days'
      AND e.value IS NOT NULL
    GROUP BY 1
    ORDER BY 2 DESC
    LIMIT 5
  ),
  targets AS (
    SELECT target_kind, target_value, count(*) AS n, max(created_at) AS last_at
    FROM public.money_reports
    GROUP BY 1, 2
    ORDER BY 3 DESC
    LIMIT 5
  ),
  reports_daily AS (
    SELECT d::date AS day, count(r.id) AS n
    FROM generate_series((SELECT start_day FROM span), CURRENT_DATE, '1 day') d
    LEFT JOIN public.money_reports r ON r.created_at::date = d::date
    GROUP BY 1
    ORDER BY 1
  ),
  feeds AS (
    SELECT src.name,
           src.enabled,
           src.licence,
           r.finished_at,
           coalesce(r.ok, false) AS ok,
           coalesce(r.written, 0) AS written,
           r.error
    FROM public.threat_sources src
    LEFT JOIN LATERAL (
      SELECT * FROM public.threat_feed_runs f
      WHERE f.source = src.name
      ORDER BY f.started_at DESC
      LIMIT 1
    ) r ON true
    ORDER BY src.enabled DESC, src.name
  )
  SELECT jsonb_build_object(
    'days', GREATEST(LEAST(p_days, 90), 1),
    'brand', p_brand,
    'daily', coalesce((SELECT jsonb_agg(jsonb_build_object(
        'day', day, 'dangerous', dangerous, 'suspicious', suspicious,
        'safe', safe, 'unknown', unknown)) FROM daily), '[]'::jsonb),
    'brands', coalesce((SELECT jsonb_agg(jsonb_build_object('brand', brand, 'n', n)) FROM brands), '[]'::jsonb),
    'targets', coalesce((SELECT jsonb_agg(jsonb_build_object(
        'kind', target_kind, 'value', target_value, 'n', n, 'last', last_at)) FROM targets), '[]'::jsonb),
    'reportsDaily', coalesce((SELECT jsonb_agg(jsonb_build_object('day', day, 'n', n)) FROM reports_daily), '[]'::jsonb),
    'feeds', coalesce((SELECT jsonb_agg(jsonb_build_object(
        'name', name, 'enabled', enabled, 'licence', licence,
        'finishedAt', finished_at, 'ok', ok, 'written', written, 'error', error)) FROM feeds), '[]'::jsonb),
    -- Failures a person still has to see. A red row in a list nobody opens is
    -- not an alert, so these come back at the top of the payload.
    'alerts', coalesce((SELECT jsonb_agg(jsonb_build_object(
        'source', source, 'message', message, 'at', created_at) ORDER BY created_at DESC)
        FROM (SELECT a.source, a.message, a.created_at
              FROM public.feed_alerts a
              JOIN public.threat_sources s ON s.name = a.source AND s.enabled
              WHERE a.acknowledged_at IS NULL
              ORDER BY a.created_at DESC LIMIT 5) alerts), '[]'::jsonb)
  );
$function$;
revoke all on function public.dashboard_owner(integer,text) from public, anon, authenticated;
grant execute on function public.dashboard_owner(integer,text) to service_role;

-- doctor_snapshot(integer)
CREATE OR REPLACE FUNCTION public.doctor_snapshot(p_days integer DEFAULT 7)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
  WITH span AS (
    SELECT now() - make_interval(days => greatest(least(coalesce(p_days, 7), 90), 1)) AS since
  ),
  licensed AS (
    SELECT name, url, kind, licence, commercial_use, enabled
    FROM public.threat_sources
    WHERE enabled
      AND commercial_use IN ('allowed', 'conditional')
  ),
  runs AS (
    SELECT source, started_at, finished_at, ok, fetched, written, error, served_from
    FROM (
      SELECT f.*, row_number() OVER (PARTITION BY f.source ORDER BY f.started_at DESC) AS rn
      FROM public.threat_feed_runs f
      WHERE f.started_at >= (SELECT since FROM span) - interval '30 days'
    ) ranked
    WHERE rn <= 10
  ),
  entry_counts AS (
    SELECT source, count(*) AS entries, max(last_seen) AS last_seen
    FROM public.threat_entries
    GROUP BY 1
  ),
  scans AS (
    SELECT content_type, verdict, processing_status, count(*) AS n
    FROM public.scan_history
    WHERE created_at >= (SELECT since FROM span)
    GROUP BY 1, 2, 3
  ),
  causes AS (
    SELECT e.title, s.content_type, count(DISTINCT e.scan_id) AS n
    FROM public.scan_evidence e
    JOIN public.scan_history s ON s.id = e.scan_id
    WHERE s.created_at >= (SELECT since FROM span)
      AND s.verdict = 'unknown'
    GROUP BY 1, 2
    ORDER BY 3 DESC
    LIMIT 40
  ),
  unanswered AS (
    SELECT s.content_preview, s.content_type, s.processing_error, s.created_at
    FROM public.scan_history s
    WHERE s.created_at >= (SELECT since FROM span)
      AND s.verdict = 'unknown'
      AND s.processing_status = 'completed'
    ORDER BY s.created_at DESC
    LIMIT 100
  ),
  stuck AS (
    SELECT id, content_type, processing_status, created_at
    FROM public.scan_history
    WHERE processing_status IN ('queued', 'processing')
    ORDER BY created_at
    LIMIT 50
  ),
  alerts AS (
    SELECT source, message, created_at
    FROM public.feed_alerts
    WHERE acknowledged_at IS NULL
    ORDER BY created_at DESC
    LIMIT 20
  ),
  tables AS (
    SELECT relname AS name,
           n_live_tup AS live_rows,
           n_tup_ins AS inserts,
           n_tup_del AS deletes,
           pg_total_relation_size(relid) AS bytes
    FROM pg_stat_user_tables
    WHERE schemaname = 'public'
    ORDER BY pg_total_relation_size(relid) DESC
    LIMIT 25
  ),
  statements AS (
    SELECT left(regexp_replace(query, '\s+', ' ', 'g'), 200) AS query,
           calls,
           round(mean_exec_time::numeric, 2) AS mean_ms,
           round(max_exec_time::numeric, 2) AS max_ms
    FROM extensions.pg_stat_statements
    WHERE query ILIKE '%scan_history%'
       OR query ILIKE '%threat_entries%'
       OR query ILIKE '%scan_evidence%'
    ORDER BY calls DESC
    LIMIT 10
  )
  SELECT jsonb_build_object(
    'generated_at', now(),
    'days', greatest(least(coalesce(p_days, 7), 90), 1),
    'feeds', coalesce((SELECT jsonb_agg(jsonb_build_object(
        'name', name, 'url', url, 'kind', kind, 'licence', licence,
        'commercial_use', commercial_use, 'enabled', enabled)) FROM licensed), '[]'::jsonb),
    'runs', coalesce((SELECT jsonb_agg(jsonb_build_object(
        'source', source, 'started_at', started_at, 'finished_at', finished_at,
        'ok', ok, 'fetched', fetched, 'written', written,
        'error', error, 'served_from', served_from)) FROM runs), '[]'::jsonb),
    'entry_counts', coalesce((SELECT jsonb_agg(jsonb_build_object(
        'source', source, 'entries', entries, 'last_seen', last_seen)) FROM entry_counts), '[]'::jsonb),
    'alerts', coalesce((SELECT jsonb_agg(jsonb_build_object(
        'source', source, 'message', message, 'created_at', created_at)) FROM alerts), '[]'::jsonb),
    'scans', coalesce((SELECT jsonb_agg(jsonb_build_object(
        'content_type', content_type, 'verdict', verdict,
        'processing_status', processing_status, 'n', n)) FROM scans), '[]'::jsonb),
    'causes', coalesce((SELECT jsonb_agg(jsonb_build_object(
        'title', title, 'content_type', content_type, 'n', n)) FROM causes), '[]'::jsonb),
    'unanswered', coalesce((SELECT jsonb_agg(jsonb_build_object(
        'preview', content_preview, 'content_type', content_type,
        'error', processing_error, 'at', created_at)) FROM unanswered), '[]'::jsonb),
    'stuck', coalesce((SELECT jsonb_agg(jsonb_build_object(
        'id', id, 'content_type', content_type,
        'processing_status', processing_status, 'created_at', created_at)) FROM stuck), '[]'::jsonb),
    'tables', coalesce((SELECT jsonb_agg(jsonb_build_object(
        'name', name, 'live_rows', live_rows, 'inserts', inserts,
        'deletes', deletes, 'bytes', bytes)) FROM tables), '[]'::jsonb),
    'statements', coalesce((SELECT jsonb_agg(jsonb_build_object(
        'query', query, 'calls', calls, 'mean_ms', mean_ms, 'max_ms', max_ms)) FROM statements), '[]'::jsonb),
    'database', jsonb_build_object(
        'bytes', pg_database_size(current_database()),
        'version', current_setting('server_version'),
        'now', now())
  );
$function$;
revoke all on function public.doctor_snapshot(integer) from public, anon, authenticated;
grant execute on function public.doctor_snapshot(integer) to service_role;

-- family_invite_code()
CREATE OR REPLACE FUNCTION public.family_invite_code()
 RETURNS text
 LANGUAGE plpgsql
AS $function$
DECLARE
    alphabet TEXT := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
    generated TEXT := '';
    i INT;
BEGIN
    FOR i IN 1..8 LOOP
        generated := generated || substr(alphabet, 1 + floor(random() * length(alphabet))::INT, 1);
    END LOOP;
    RETURN generated;
END;
$function$;
revoke all on function public.family_invite_code() from public, anon, authenticated;
grant execute on function public.family_invite_code() to service_role;

-- handle_new_user()
CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
    INSERT INTO public.profiles (id, email, full_name, role)
    VALUES (
        NEW.id,
        NEW.email,
        COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', split_part(COALESCE(NEW.email, ''), '@', 1)),
        CASE WHEN NEW.raw_user_meta_data->>'role' = 'guardian' THEN 'guardian' ELSE 'senior' END
    )
    ON CONFLICT (id) DO NOTHING;
    RETURN NEW;
END;
$function$;
revoke all on function public.handle_new_user() from public, anon, authenticated;
grant execute on function public.handle_new_user() to service_role;

-- hook_password_verification_attempt(jsonb)
CREATE OR REPLACE FUNCTION public.hook_password_verification_attempt(event jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
    v_user uuid;
    v_valid boolean;
    v_failed integer;
    v_locked timestamp with time zone;
    v_window timestamp with time zone;
    v_message text := 'كلمة المرور غير صحيحة، وقد تكرر ذلك مرات كثيرة. انتظر بضع دقائق ثم أعد المحاولة.';
begin
    begin
        v_user := (event->>'user_id')::uuid;
        v_valid := (event->>'valid')::boolean;
    exception when others then
        return jsonb_build_object('decision', 'continue');
    end;

    if v_user is null then
        return jsonb_build_object('decision', 'continue');
    end if;

    select failed, locked_until, window_started_at
      into v_failed, v_locked, v_window
      from public.signin_attempts
     where user_id = v_user;

    if v_locked is not null and v_locked > now() then
        return jsonb_build_object('error', jsonb_build_object('http_code', 429, 'message', v_message));
    end if;

    if v_valid is true then
        delete from public.signin_attempts where user_id = v_user;
        return jsonb_build_object('decision', 'continue');
    end if;

    if v_window is null or v_window < now() - interval '15 minutes' then
        v_failed := 1;
        v_window := now();
    else
        v_failed := coalesce(v_failed, 0) + 1;
    end if;

    v_locked := case when v_failed >= 5 then now() + interval '15 minutes' else null end;

    insert into public.signin_attempts (user_id, failed, window_started_at, locked_until)
    values (v_user, v_failed, v_window, v_locked)
    on conflict (user_id) do update
       set failed = excluded.failed,
           window_started_at = excluded.window_started_at,
           locked_until = coalesce(excluded.locked_until, public.signin_attempts.locked_until);

    if v_locked is not null then
        return jsonb_build_object('error', jsonb_build_object('http_code', 429, 'message', v_message));
    end if;

    return jsonb_build_object('decision', 'continue');
exception when others then
    return jsonb_build_object('decision', 'continue');
end;
$function$;
revoke all on function public.hook_password_verification_attempt(jsonb) from public, anon, authenticated;
grant execute on function public.hook_password_verification_attempt(jsonb) to service_role, supabase_auth_admin;

-- ingest_threat_entries(text,text,jsonb)
CREATE OR REPLACE FUNCTION public.ingest_threat_entries(p_source text, p_kind text, p_entries jsonb)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    written INTEGER;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM public.threat_sources WHERE name = p_source) THEN
        RAISE EXCEPTION 'unknown threat source: %', p_source;
    END IF;

    INSERT INTO public.threat_entries (source, kind, entry, host, first_seen, last_seen)
    SELECT p_source,
           p_kind,
           item->>'entry',
           item->>'host',
           NOW(),
           NOW()
    FROM jsonb_array_elements(p_entries) AS item
    WHERE item->>'entry' IS NOT NULL
      AND item->>'host' IS NOT NULL
    ON CONFLICT (source, kind, entry) DO UPDATE SET last_seen = NOW();

    GET DIAGNOSTICS written = ROW_COUNT;
    RETURN written;
END;
$function$;
revoke all on function public.ingest_threat_entries(text,text,jsonb) from public, anon, authenticated;
grant execute on function public.ingest_threat_entries(text,text,jsonb) to service_role;

-- learning_feedback_delete(text)
CREATE OR REPLACE FUNCTION public.learning_feedback_delete(p_subject_key text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
    removed integer;
begin
    delete from public.learning_feedback where subject_key = p_subject_key;
    get diagnostics removed = row_count;
    return removed;
end;
$function$;
revoke all on function public.learning_feedback_delete(text) from public, anon, authenticated;
grant execute on function public.learning_feedback_delete(text) to service_role;

-- leave_circle()
CREATE OR REPLACE FUNCTION public.leave_circle()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
    v_uid uuid := auth.uid();
begin
    if v_uid is null then
        raise exception 'not authenticated' using errcode = '28000';
    end if;
    update public.profiles set guardian_id = null where id = v_uid;
    return jsonb_build_object('ok', true);
end;
$function$;
revoke all on function public.leave_circle() from public, anon, authenticated;
grant execute on function public.leave_circle() to authenticated, service_role;

-- link_senior_to_me(uuid)
CREATE OR REPLACE FUNCTION public.link_senior_to_me(p_senior_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_my_role text;
  v_senior_role text;
  v_current_guardian uuid;
begin
  -- Must be logged in
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  -- Caller must be a guardian
  select role
  into v_my_role
  from public.profiles
  where id = auth.uid();

  if v_my_role is distinct from 'guardian' then
    raise exception 'Only guardians can link seniors';
  end if;

  -- Cannot link yourself
  if p_senior_id = auth.uid() then
    raise exception 'You cannot link yourself';
  end if;

  -- Read target senior
  select role, guardian_id
  into v_senior_role, v_current_guardian
  from public.profiles
  where id = p_senior_id;

  if not found then
    raise exception 'Senior profile not found';
  end if;

  if v_senior_role is distinct from 'senior' then
    raise exception 'Target user is not a senior';
  end if;

  -- Prevent taking a senior from another guardian
  if v_current_guardian is not null
     and v_current_guardian <> auth.uid() then
    raise exception 'Senior is already linked to another guardian';
  end if;

  update public.profiles
  set guardian_id = auth.uid()
  where id = p_senior_id;
end;
$function$;
revoke all on function public.link_senior_to_me(uuid) from public, anon, authenticated;
grant execute on function public.link_senior_to_me(uuid) to service_role;

-- mark_notification_read(uuid)
CREATE OR REPLACE FUNCTION public.mark_notification_read(p_notification_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_user_id uuid;
    v_updated boolean;
BEGIN
    v_user_id := auth.uid();

    IF v_user_id IS NULL THEN
        RAISE EXCEPTION
            USING
                ERRCODE = '42501',
                MESSAGE = 'Authentication required.';
    END IF;

    IF p_notification_id IS NULL THEN
        RAISE EXCEPTION 'Notification ID cannot be null.';
    END IF;

    UPDATE public.notifications AS n
    SET is_read = true
    WHERE n.id = p_notification_id
      AND n.user_id = v_user_id
      AND n.is_read = false
    RETURNING true INTO v_updated;

    -- تسجل Audit غير إلا تبدلات من false إلى true
    IF FOUND THEN
        PERFORM public.write_audit_log(
            p_user_id => v_user_id,
            p_action => 'notification_marked_read',
            p_resource => 'notifications',
            p_resource_id => p_notification_id
        );

        RETURN true;
    END IF;

    -- إذا كانت مقروءة من قبل، رجع true بلا تكرار Audit
    IF EXISTS (
        SELECT 1
        FROM public.notifications AS n
        WHERE n.id = p_notification_id
          AND n.user_id = v_user_id
          AND n.is_read = true
    ) THEN
        RETURN true;
    END IF;

    RAISE EXCEPTION
        USING
            ERRCODE = '42501',
            MESSAGE = 'Notification not found or access denied.';
END;
$function$;
revoke all on function public.mark_notification_read(uuid) from public, anon, authenticated;
grant execute on function public.mark_notification_read(uuid) to authenticated, service_role;

-- money_report_summary(text)
CREATE OR REPLACE FUNCTION public.money_report_summary(p_value text)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT jsonb_build_object(
    'count', (SELECT count(*) FROM public.money_reports WHERE target_value = p_value),
    'first', (SELECT min(created_at) FROM public.money_reports WHERE target_value = p_value),
    'last',  (SELECT max(created_at) FROM public.money_reports WHERE target_value = p_value),
    'reasons', COALESCE((
      SELECT jsonb_object_agg(reason, c)
      FROM (SELECT reason, count(*) AS c FROM public.money_reports WHERE target_value = p_value GROUP BY reason) r
    ), '{}'::jsonb)
  );
$function$;
revoke all on function public.money_report_summary(text) from public, anon, authenticated;
grant execute on function public.money_report_summary(text) to service_role;

-- money_reports_recent(text,timestamp with time zone)
CREATE OR REPLACE FUNCTION public.money_reports_recent(p_reporter text, p_since timestamp with time zone)
 RETURNS integer
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT count(*)::int FROM public.money_reports WHERE reporter_key = p_reporter AND created_at >= p_since;
$function$;
revoke all on function public.money_reports_recent(text,timestamp with time zone) from public, anon, authenticated;
grant execute on function public.money_reports_recent(text,timestamp with time zone) to service_role;

-- number_report_events(text)
CREATE OR REPLACE FUNCTION public.number_report_events(p_number text)
 RETURNS TABLE(number_e164 text, report_ref bigint, source text, category text, created_at timestamp with time zone, reporter_key text)
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
                                                                                                                                                  SELECT nr.number_e164, nr.report_ref, nr.source, nr.category, nr.created_at, mr.reporter_key
                                                                                                                                                      FROM public.number_reports AS nr
                                                                                                                                                          LEFT JOIN public.money_reports AS mr ON mr.id = nr.report_ref
                                                                                                                                                             WHERE nr.number_e164 = p_number
                                                                                                                                                                  AND nr.created_at <= NOW()
                                                                                                                                                                       AND p_number ~ '^\+212[67][0-9]{8}$'
                                                                                                                                                                          ORDER BY nr.created_at ASC;
                                                                                                                                                                          $function$;
revoke all on function public.number_report_events(text) from public, anon, authenticated;
grant execute on function public.number_report_events(text) to service_role;

-- process_my_scan(uuid)
CREATE OR REPLACE FUNCTION public.process_my_scan(p_scan_id uuid)
 RETURNS TABLE(risk_score integer, risk_level text, incident_id uuid, notification_id uuid)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_authenticated_user uuid;
BEGIN
    v_authenticated_user := auth.uid();

    IF v_authenticated_user IS NULL THEN
        RAISE EXCEPTION
            USING
                ERRCODE = '42501',
                MESSAGE = 'Authentication required.';
    END IF;

    IF p_scan_id IS NULL THEN
        RAISE EXCEPTION 'Scan ID cannot be null.';
    END IF;

    -- ما نكشفوش واش Scan موجودة عند مستخدم آخر
    IF NOT EXISTS (
        SELECT 1
        FROM public.scan_history AS sh
        WHERE sh.id = p_scan_id
          AND sh.user_id = v_authenticated_user
    ) THEN
        RAISE EXCEPTION
            USING
                ERRCODE = '42501',
                MESSAGE = 'Scan not found or access denied.';
    END IF;

    RETURN QUERY
    SELECT *
    FROM public.process_scan(p_scan_id);
END;
$function$;
revoke all on function public.process_my_scan(uuid) from public, anon, authenticated;
grant execute on function public.process_my_scan(uuid) to service_role;

-- profiles_role_is_not_self_service()
CREATE OR REPLACE FUNCTION public.profiles_role_is_not_self_service()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
    IF NEW.role IS DISTINCT FROM OLD.role AND auth.uid() IS NOT NULL THEN
        RAISE EXCEPTION 'role is not something an account changes about itself' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
END;
$function$;
revoke all on function public.profiles_role_is_not_self_service() from public, anon, authenticated;
grant execute on function public.profiles_role_is_not_self_service() to authenticated, anon, service_role;
-- Live, this one is executable by PUBLIC: it is a trigger function, so there is
-- no way to call it directly.
grant execute on function public.profiles_role_is_not_self_service() to public;

-- prune_threat_entries(text,timestamp with time zone)
CREATE OR REPLACE FUNCTION public.prune_threat_entries(p_source text, p_before timestamp with time zone)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    removed INTEGER;
BEGIN
    DELETE FROM public.threat_entries
    WHERE source = p_source
      AND last_seen < p_before;
    GET DIAGNOSTICS removed = ROW_COUNT;
    RETURN removed;
END;
$function$;
revoke all on function public.prune_threat_entries(text,timestamp with time zone) from public, anon, authenticated;
grant execute on function public.prune_threat_entries(text,timestamp with time zone) to service_role;

-- push_endpoint_is_push_service()
CREATE OR REPLACE FUNCTION public.push_endpoint_is_push_service()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
    h text;
begin
    if new.endpoint is null or position('://' in new.endpoint) = 0 then
        raise exception 'push endpoint is not a URL' using errcode = '22023';
    end if;
    if lower(split_part(new.endpoint, '://', 1)) <> 'https' then
        raise exception 'push endpoint must be https' using errcode = '22023';
    end if;
    h := lower(split_part(split_part(new.endpoint, '://', 2), '/', 1));
    h := split_part(h, ':', 1);
    if h = ''
       or h = 'fcm.googleapis.com'
       or h = 'android.googleapis.com'
       or h = 'web.push.apple.com'
       or h = 'push.apple.com'
       or h = 'updates.push.services.mozilla.com'
       or h = 'push.services.mozilla.com'
       or h like '%.fcm.googleapis.com'
       or h like '%.push.apple.com'
       or h like '%.push.services.mozilla.com'
       or h like '%.notify.windows.com'
       or h like '%.notify.windows.com:443'
    then
        return new;
    end if;
    raise exception 'push endpoint host is not a push service' using errcode = '22023';
end;
$function$;
revoke all on function public.push_endpoint_is_push_service() from public, anon, authenticated;
grant execute on function public.push_endpoint_is_push_service() to service_role;

-- raise_sos(double precision,double precision,double precision)
CREATE OR REPLACE FUNCTION public.raise_sos(p_lat double precision DEFAULT NULL::double precision, p_lng double precision DEFAULT NULL::double precision, p_accuracy double precision DEFAULT NULL::double precision)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$;
revoke all on function public.raise_sos(double precision,double precision,double precision) from public, anon, authenticated;
grant execute on function public.raise_sos(double precision,double precision,double precision) to authenticated, service_role;

-- rate_limit_hit(text,timestamp with time zone)
CREATE OR REPLACE FUNCTION public.rate_limit_hit(p_bucket text, p_window_start timestamp with time zone)
 RETURNS integer
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
    INSERT INTO public.rate_limit_windows (bucket, window_start, hits)
    VALUES (p_bucket, p_window_start, 1)
    ON CONFLICT (bucket, window_start)
    DO UPDATE SET hits = public.rate_limit_windows.hits + 1
    RETURNING hits;
$function$;
revoke all on function public.rate_limit_hit(text,timestamp with time zone) from public, anon, authenticated;
grant execute on function public.rate_limit_hit(text,timestamp with time zone) to service_role;

-- record_number_report()
CREATE OR REPLACE FUNCTION public.record_number_report()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
                                                                                  BEGIN
                                                                                    IF NEW.target_kind <> 'phone' THEN RETURN NEW; END IF;
                                                                                      -- Not a Moroccan mobile number: nothing to register. Never block the user's report.
                                                                                        IF NEW.target_value !~ '^\+212[67][0-9]{8}$' THEN RETURN NEW; END IF;
                                                                                          INSERT INTO public.number_reports (number_e164, report_ref, source, category, created_at)
                                                                                            VALUES (NEW.target_value, NEW.id, 'user_report',
                                                                                                      CASE WHEN NEW.reason IN ('bank_information','asked_money','fake_seller','fake_buyer','fake_job','family_emergency','other')
                                                                                                                  THEN NEW.reason ELSE 'other' END,
                                                                                                                            NEW.created_at)
                                                                                                                              ON CONFLICT DO NOTHING;
                                                                                                                                RETURN NEW;
                                                                                                                                END;
                                                                                                                                $function$;
revoke all on function public.record_number_report() from public, anon, authenticated;
grant execute on function public.record_number_report() to service_role;

-- refresh_threat_hosts_cache()
CREATE OR REPLACE FUNCTION public.refresh_threat_hosts_cache()
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
 SET statement_timeout TO '60s'
AS $function$
DECLARE
    v TEXT;
    h TEXT;
    c INTEGER;
BEGIN
    -- The version is when this snapshot was built, not when the last feed ran.
    -- They are different facts, and using the feed's date made a three day old
    -- list announce itself as yesterday's.
    v := TO_CHAR(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD');

    SELECT COALESCE(STRING_AGG(DISTINCT e.host, E'\n'), ''), COUNT(DISTINCT e.host)
      INTO h, c
      FROM public.threat_entries e
      JOIN public.threat_sources s ON s.name = e.source
     WHERE s.enabled = TRUE AND e.host IS NOT NULL;

    INSERT INTO public.threat_hosts_cache (version, hosts, host_count, built_at)
    VALUES (v, h, c, NOW())
    ON CONFLICT (version) DO UPDATE
       SET hosts      = EXCLUDED.hosts,
           host_count = EXCLUDED.host_count,
           built_at   = NOW();

    DELETE FROM public.threat_hosts_cache WHERE version <> v;

    RETURN v;
END;
$function$;
revoke all on function public.refresh_threat_hosts_cache() from public, anon, authenticated;
grant execute on function public.refresh_threat_hosts_cache() to service_role;

-- remove_member(uuid)
CREATE OR REPLACE FUNCTION public.remove_member(p_senior_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$;
revoke all on function public.remove_member(uuid) from public, anon, authenticated;
grant execute on function public.remove_member(uuid) to authenticated, service_role;

-- set_minor_guardian_consent(uuid,boolean)
CREATE OR REPLACE FUNCTION public.set_minor_guardian_consent(p_senior_id uuid, p_approved boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_guardian_id uuid;
  v_guardian_role text;
  v_senior_age_band text;
begin
  -- Must be authenticated
  v_guardian_id := auth.uid();

  if v_guardian_id is null then
    raise exception 'Authentication required';
  end if;

  -- Caller must really be a guardian
  select role
  into v_guardian_role
  from public.profiles
  where id = v_guardian_id;

  if v_guardian_role is distinct from 'guardian' then
    raise exception 'Only guardians can manage consent';
  end if;

  -- Target must be a linked minor
  select age_band
  into v_senior_age_band
  from public.profiles
  where id = p_senior_id
    and role = 'senior'
    and guardian_id = v_guardian_id;

  if not found then
    raise exception 'Linked senior not found';
  end if;

  -- Consent management is only for minors
  if v_senior_age_band is null then
    raise exception 'Age band has not been set';
  end if;

  if v_senior_age_band = '18_plus' then
    raise exception 'Guardian consent is not required for this user';
  end if;

  if p_approved then
    update public.profiles
    set
      guardian_consent_status = 'approved',
      guardian_consent_at = now(),
      guardian_consent_revoked_at = null
    where id = p_senior_id;
  else
    update public.profiles
    set
      guardian_consent_status = 'revoked',
      guardian_consent_at = null,
      guardian_consent_revoked_at = now()
    where id = p_senior_id;
  end if;
end;
$function$;
revoke all on function public.set_minor_guardian_consent(uuid,boolean) from public, anon, authenticated;
grant execute on function public.set_minor_guardian_consent(uuid,boolean) to authenticated, service_role;

-- set_my_age_band(text)
CREATE OR REPLACE FUNCTION public.set_my_age_band(p_age_band text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_user_id uuid;
  v_age_band text;
  v_existing_age_band text;
  v_guardian_id uuid;
begin
  v_user_id := auth.uid();
  v_age_band := lower(btrim(p_age_band));

  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  if v_age_band not in (
    'under_13',
    '13_17',
    '18_plus'
  ) then
    raise exception 'Invalid age band';
  end if;

  select
    age_band,
    guardian_id
  into
    v_existing_age_band,
    v_guardian_id
  from public.profiles
  where id = v_user_id;

  if not found then
    raise exception 'Profile not found';
  end if;

  /*
    Don't allow users to repeatedly change their
    age category from the frontend.
  */
  if v_existing_age_band is not null then
    raise exception 'Age band has already been set';
  end if;

  /*
    Under-13 accounts must already be linked
    to a guardian.
  */
  if v_age_band = 'under_13'
     and v_guardian_id is null then
    raise exception 'Guardian required for this age group';
  end if;

  update public.profiles
  set
    age_band = v_age_band,

    guardian_consent_status =
      case
        when v_age_band = '18_plus'
          then 'not_required'

        when v_age_band = 'under_13'
          then 'pending'

        /*
          We do NOT automatically approve or waive
          consent for ages 13-17 because jurisdiction
          can affect the requirement.
        */
        else 'pending'
      end,

    guardian_consent_at = null,
    guardian_consent_revoked_at = null
  where id = v_user_id;
end;
$function$;
revoke all on function public.set_my_age_band(text) from public, anon, authenticated;
grant execute on function public.set_my_age_band(text) to authenticated, service_role;

-- set_share_level(text)
CREATE OR REPLACE FUNCTION public.set_share_level(p_level text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$;
revoke all on function public.set_share_level(text) from public, anon, authenticated;
grant execute on function public.set_share_level(text) to authenticated, service_role;

-- threat_feed_refresh(text,boolean)
CREATE OR REPLACE FUNCTION public.threat_feed_refresh(p_source text, p_force boolean DEFAULT false)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_secret text;
  v_last   timestamptz;
  v_req    bigint;
begin
  if p_source is null or length(btrim(p_source)) = 0 then
    raise exception 'threat_feed_refresh: p_source is required';
  end if;

  select s.decrypted_secret into v_secret
  from vault.decrypted_secrets s
  where s.name = 'sussbury_ingest_cron_secret'
  limit 1;
  if v_secret is null then
    raise exception 'threat_feed_refresh: the ingest secret is not in the vault';
  end if;

  if not p_force then
    select max(r.finished_at) into v_last
    from public.threat_feed_runs r
    where r.source = p_source and r.ok;
    if v_last is not null and v_last > (now() - interval '22 hours') then
      raise notice 'threat_feed_refresh: % last succeeded at %, skipping', p_source, v_last;
      return null;
    end if;
  end if;

  select net.http_post(
    url := 'https://sussbury.vercel.app/api/v1/internal/ingest/' || p_source,
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || v_secret,
      'Content-Type', 'application/json',
      'User-Agent', 'sussbury-pg-cron/1.0 (+https://sussbury.vercel.app)'
    ),
    body := jsonb_build_object('source', p_source, 'trigger', 'pg_cron'),
    timeout_milliseconds := 60000
  ) into v_req;

  return v_req;
end;
$function$;
revoke all on function public.threat_feed_refresh(text,boolean) from public, anon, authenticated;
grant execute on function public.threat_feed_refresh(text,boolean) to service_role;

-- threat_hosts()
CREATE OR REPLACE FUNCTION public.threat_hosts()
 RETURNS text
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
    SELECT COALESCE(
             (SELECT hosts FROM public.threat_hosts_cache ORDER BY built_at DESC LIMIT 1),
             ''
           );
$function$;
revoke all on function public.threat_hosts() from public, anon, authenticated;
grant execute on function public.threat_hosts() to service_role;

-- toggle_saved_scan(uuid)
CREATE OR REPLACE FUNCTION public.toggle_saved_scan(p_scan_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_user uuid := auth.uid();
  v_saved boolean;
begin
  if v_user is null then
    raise exception 'not authenticated';
  end if;
  update public.scan_history
     set saved = not saved
   where id = p_scan_id and user_id = v_user
  returning saved into v_saved;
  if v_saved is null then
    raise exception 'scan not found';
  end if;
  return v_saved;
end;
$function$;
revoke all on function public.toggle_saved_scan(uuid) from public, anon, authenticated;
grant execute on function public.toggle_saved_scan(uuid) to authenticated, service_role;

-- update_updated_at_column()
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$function$;
revoke all on function public.update_updated_at_column() from public, anon, authenticated;
grant execute on function public.update_updated_at_column() to service_role;
