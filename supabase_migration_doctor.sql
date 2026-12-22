-- ---------------------------------------------------------------------------
-- The measurements the system doctor reads.
--
-- The doctor is the fourth algorithm: it judges the system, not the message.
-- Everything it needs is an aggregate, so it never pulls rows to count them,
-- and the whole read is one call.
--
-- Why a function and not a set of REST queries: three of the five families are
-- group-bys the REST API cannot express (counts by verdict and content type,
-- evidence titles behind the unanswered checks, per-table growth). Doing them
-- here keeps the doctor to one round trip instead of a dozen, and keeps the
-- figures consistent with each other: one snapshot, one clock.
--
-- Service role only. It reads the owner's scan history and the storage
-- statistics, so it is not a public surface.
-- Safe to re-run.
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.doctor_snapshot(p_days INT DEFAULT 7)
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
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
$$;

REVOKE ALL ON FUNCTION public.doctor_snapshot(INT) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.doctor_snapshot(INT) TO service_role;
