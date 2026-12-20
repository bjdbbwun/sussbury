-- ---------------------------------------------------------------------------
-- Which feeds the scan may read, and on what terms.
--
-- Decision, 20 December 2026: run only the feeds whose own terms permit
-- commercial use, and take destroylist's Primary files to replace the freshness
-- OpenPhish was providing. The rows of the feeds that leave are deleted rather
-- than left dormant: a lookup must not be able to answer from data we are no
-- longer entitled to hold.
--
-- The rule this file records, and that app.ts now enforces in code as well:
-- a source is read only when commercial_use is 'allowed' or 'conditional'.
-- 'enabled' on its own is not enough, so a later migration that flips enabled
-- back on cannot bring a forbidden feed back into the scan path by accident.
--
--   phishtank            allowed      first-party publisher, commercial use free
--   cert_polska          allowed      NASK's own Warning List, any purpose
--   spam404              conditional  CC BY-SA 4.0, (c) 2021 Spam404: commercial
--                                     use allowed; credit the source, link the
--                                     licence, share adaptations alike
--   destroylist          conditional  MIT, (c) 2019 PhishDestroy; the project's
--                                     copyright page covers the data and waives
--                                     database rights; credit the source
--   destroylist_verified conditional  same licence, content-verified subset
--   openphish            forbidden    off, rows deleted
--   phishing_army        unconfirmed  off, rows deleted
--   urlhaus              forbidden    off, rows deleted
--   stevenblack          unconfirmed  off, rows deleted
--
-- destroylist's Community files are never ingested at any severity: they
-- aggregate other people's feeds, OpenPhish among them, which is the whole
-- problem this file settles. Only the Primary files are listed here.
--
-- Each source may carry a fallback_url. The ingest reads url first and only
-- falls back when it refuses, and it records which host answered on the run
-- (threat_feed_runs.served_from), so a reader can tell freshness from the log.
-- For destroylist the primary is the raw GitHub host and the fallback is the
-- CDN: measured at 16:18 UTC on 20 Dec 2026, the CDN copy was generated
-- 2026-12-19 23:17 UTC with 129,405 domains while the raw copy was generated
-- 2026-12-20 11:17 UTC with 129,542. Twelve hours is the freshness the feed was
-- taken for.
--
-- Safe to re-run.
-- ---------------------------------------------------------------------------

-- The old constraint only allowed three values. Drop it by looking up whatever
-- it is called on this database rather than assuming the name, then add the
-- widened one. Re-running drops and re-adds the same constraint, which is a
-- no-op for the data.
DO $$
DECLARE
    existing RECORD;
BEGIN
    FOR existing IN
        SELECT conname
        FROM pg_constraint
        WHERE conrelid = 'public.threat_sources'::regclass
          AND contype = 'c'
          AND pg_get_constraintdef(oid) ILIKE '%commercial_use%'
    LOOP
        EXECUTE format('ALTER TABLE public.threat_sources DROP CONSTRAINT %I', existing.conname);
    END LOOP;
END $$;

ALTER TABLE public.threat_sources
    ADD CONSTRAINT threat_sources_commercial_use_check
    CHECK (commercial_use IN ('allowed', 'conditional', 'forbidden', 'unconfirmed'));

-- The feeds that stay, and what their terms actually say.
UPDATE public.threat_sources SET enabled = true, commercial_use = 'allowed',
  licence = 'PhishTank Terms of Use: Data, including the API, available for commercial use without charge; the work is CC BY-SA 2.5'
  WHERE name = 'phishtank';

UPDATE public.threat_sources SET enabled = true, commercial_use = 'allowed',
  licence = 'CERT Polska Warning List: any purpose, including commercial, no warranty, attribution not required'
  WHERE name = 'cert_polska';

-- Spam404 does have a licence. It sits in a directory named LICENSE.md, which
-- is why an earlier read of the repository said "no licence declared":
-- CC BY-SA 4.0, (c) 2021 Spam404. Commercial use is allowed under three
-- conditions we meet: credit the source, link the licence, and share
-- adaptations under the same licence.
UPDATE public.threat_sources SET enabled = true, commercial_use = 'conditional',
  licence = 'CC BY-SA 4.0, (c) 2021 Spam404. Commercial use allowed. Conditions: credit Spam404, link the licence (creativecommons.org/licenses/by-sa/4.0), and share adaptations under the same licence.'
  WHERE name = 'spam404';

UPDATE public.threat_sources SET enabled = false, commercial_use = 'forbidden',
  licence = 'Non-commercial use only (openphish.com/terms.html). Removed from the scan path on 20 Dec 2026.'
  WHERE name = 'openphish';

UPDATE public.threat_sources SET enabled = false, commercial_use = 'unconfirmed',
  licence = 'Aggregator: its own terms add no restriction but grant no rights over upstream data, and its published list mixes sources including OpenPhish, which forbids commercial use without written consent. No per-entry attribution, so the OpenPhish-derived rows cannot be held back.'
  WHERE name = 'phishing_army';

UPDATE public.threat_sources SET enabled = false, commercial_use = 'forbidden',
  licence = 'File export retired 21 Oct 2026 (410 Gone). abuse.ch terms allow free use only for non-commercial purposes; commercial use needs a paid subscription.'
  WHERE name = 'urlhaus';

UPDATE public.threat_sources SET enabled = false, commercial_use = 'unconfirmed',
  licence = 'Aggregator: MIT covers its build code, not the data. One upstream list (someonewhocares.org) permits copying and distribution for non-commercial uses only, so the merged file carries that limit.'
  WHERE name = 'stevenblack';

-- Two columns the ingest needs: where to look when the primary url refuses, and
-- which url actually served a run.
ALTER TABLE public.threat_sources ADD COLUMN IF NOT EXISTS fallback_url TEXT;
ALTER TABLE public.threat_feed_runs ADD COLUMN IF NOT EXISTS served_from TEXT;

-- The replacement: destroylist's Primary files. The raw host is read first
-- because it is the fresh one; the CDN the project recommends is the fallback,
-- for the days raw.githubusercontent answers 429 under load.
--
--   destroylist           Primary Live: domains that resolve in DNS right now.
--                         Read at medium weight: resolving is not a finding.
--   destroylist_verified  Primary Content: the same curation, but only domains
--                         where the phishing page itself was fetched and
--                         confirmed. Keeps the full weight.
--
-- Both are fetched from jsDelivr, both plain one-domain-per-line files, so the
-- existing 'domains' parser reads them unchanged.
INSERT INTO public.threat_sources (name, url, kind, licence, commercial_use, enabled, notes, fallback_url)
VALUES
    (
        'destroylist',
        'https://raw.githubusercontent.com/phishdestroy/destroylist/main/rootlist/formats/primary_active/domains.txt',
        'domains',
        'MIT, (c) 2019 PhishDestroy. phishdestroy.io/copyright releases the data and any database rights under the same MIT terms. Condition: credit PhishDestroy and link the licence. The PhishDestroy name and logo may not be used to imply endorsement.',
        'conditional',
        TRUE,
        'Primary Live: about 129k domains, DNS-verified to resolve right now. Community files are never ingested. Measured 20 Dec 2026 from the raw host: 2.98 MB, 129,542 domains, 0.2 s fetch, 87 ms parse.',
        'https://cdn.jsdelivr.net/gh/phishdestroy/destroylist@main/rootlist/formats/primary_active/domains.txt'
    ),
    (
        'destroylist_verified',
        'https://raw.githubusercontent.com/phishdestroy/destroylist/main/dns/content_active.txt',
        'domains',
        'MIT, (c) 2019 PhishDestroy. phishdestroy.io/copyright releases the data and any database rights under the same MIT terms. Condition: credit PhishDestroy and link the licence. The PhishDestroy name and logo may not be used to imply endorsement.',
        'conditional',
        TRUE,
        'Primary Content: about 27k domains where the phishing page was fetched and confirmed. Measured 20 Dec 2026 from the raw host: 482 KB, 26,913 domains, 0.3 s fetch, 7 ms parse.',
        'https://cdn.jsdelivr.net/gh/phishdestroy/destroylist@main/dns/content_active.txt'
    )
ON CONFLICT (name) DO UPDATE
    SET url = EXCLUDED.url,
        kind = EXCLUDED.kind,
        licence = EXCLUDED.licence,
        commercial_use = EXCLUDED.commercial_use,
        enabled = EXCLUDED.enabled,
        notes = EXCLUDED.notes,
        fallback_url = EXCLUDED.fallback_url;

-- The rows those feeds already wrote. Deleting them is what makes switching a
-- source off mean something for the entries it produced while it was on.
DELETE FROM public.threat_entries
WHERE source IN ('openphish', 'phishing_army', 'urlhaus', 'stevenblack');
