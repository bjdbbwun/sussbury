# Sussbury

A safety app for families in Morocco: paste a link, a message or a picture of
one, or a wallet address, and get a verdict with the reasons behind it, and a
family view showing who is linked to whom and which alerts came in. When a check
comes back dangerous, the family circle is told without anyone pressing a
button. That is the whole app on purpose: everything else that used to sit next
to it has been removed rather than left in as a demo.

Intended domain: **sussbury.com** (this project does not own it yet).

## Status

- The scan pipeline works end to end with no API key and no model: Sussbury's
  own threat table, DNS, the domain's registration date, the redirect chain, TLS
  and what the page asks for, merged into a verdict and stored in Supabase.
- Messages the rules do not recognise go to a model, which can raise a verdict
  and never lower one. A model-only clear is not allowed to say "safe": the card
  says what was actually established. `docs/ai-layer.md` has the design and the
  measured cost.
- A dangerous verdict raises the family alert on the server, in the analyze
  path, once per scan, and the person is told on the card that it happened.
- The database migrations match the code and can be applied from scratch or
  re-run on an existing project.
- The app has five tabs: Overview (what was checked this week, then the check
  itself), History, Family, Settings, and Owner for an allowlisted account.
  Everything a user sees is either measured or clearly labelled as a simulation.
- 566 automated tests (`npm test`), and the Vercel build runs them before it
  builds: `npm run lint && npm test && npm run build:client`.

## Quick start

Requirements: Node.js 20 or newer and a Supabase project. The scan needs no
third-party key.

```bash
npm install
cp .env.example .env      # then fill in the values
npm run dev               # http://localhost:3000
```

Apply the database schema once, in the Supabase SQL editor, as the project
owner:

```bash
# paste each file in this order; every one is safe to re-run
supabase_migration.sql
supabase_migration_addendum.sql
supabase_migration_ai_judge.sql
supabase_migration_blocklists.sql
supabase_migration_family_alert.sql
supabase_migration_family_invites.sql
supabase_migration_feed_alerts.sql
supabase_migration_feed_licences.sql
supabase_migration_feed_licences_enforced.sql
supabase_migration_learning_feedback.sql
supabase_migration_money_reports.sql
supabase_migration_owner_dashboard.sql
supabase_migration_public_reports.sql
supabase_migration_radar.sql
supabase_migration_scan_source.sql
supabase_migration_schema_gaps.sql
supabase_migration_security_hardening.sql
supabase_migration_threat_ingest.sql
supabase_migration_threat_ingest_rpc.sql
supabase_migration_threat_sources_permitted.sql
supabase_migration_verdict_unknown.sql
```

Production build:

```bash
npm run build             # vite build + esbuild bundle of server.ts into dist/
npm start                 # serves dist/ and the API on port 3000
npm run lint              # tsc --noEmit
```

## Environment variables

| Variable | Used by | Notes |
| --- | --- | --- |
| `URLHAUS_AUTH_KEY` | server | Optional. Adds abuse.ch URLhaus to the blocklists; the keyless feeds run without it. |
| `SUPABASE_URL` | server | Project URL. |
| `SUPABASE_SERVICE_ROLE_KEY` | server | Bypasses RLS. Never expose it to the browser. |
| `MONEY_REPORT_PEPPER` | server | Salt for hashed reporter keys. Required: the money routes answer 503 without it. |
| `SYSTEM_SCAN_SECRET` | server | Marks a scan as the system's own. The service role key is not accepted for this. |
| `PUBLIC_ORIGIN` | server | Canonical origin for links and the sitemap, so they do not follow the request host. |
| `CRON_SECRET` | server | What the feed crons present. |
| `OWNER_EMAILS` | server | Comma-separated allowlist for the owner dashboard. Empty means nobody. |
| `CORS_ALLOWED_ORIGINS` | server | Comma-separated origins allowed to call the API cross-origin. Empty is correct when the app is served from the same origin. |
| `VITE_SUPABASE_URL` | client | Inlined into the bundle. Public value. |
| `VITE_SUPABASE_ANON_KEY` | client | Inlined into the bundle. The public anon key, never the service role key. |
| `CLOUDFLARE_ACCOUNT_ID` | server | Cloudflare account that serves Workers AI. Not secret. |
| `CLOUDFLARE_AI_TOKEN` | server | Workers AI: Read token. Without it the model layer stays off and the rules answer alone. |
| `CLOUDFLARE_AI_MODEL` | server | Optional. Defaults to `@cf/google/gemma-4-26b-a4b-it`. |
| `AI_DAILY_CAP` / `AI_USER_DAILY_CAP` | server | Optional. Model calls a day, app-wide (500) and per account (20). |
| `FEEDBACK_PEPPER` | server | Salt for the feedback loop's deletion handle. Required: without it no feedback is stored, and account deletion refuses to start. |
| `PUBLIC_REPORTS` / `PUBLIC_REPORTS_INDEX` | server | The public report pages are off unless `on`, and kept out of search engines unless that one is `on` too. |
| `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` | server | The Web Push key pair (`npx web-push generate-vapid-keys`). Without both, the family alert is recorded but no notification leaves. |
| `VAPID_SUBJECT` | server | Optional `mailto:` or `https:` contact for the push services. |
| `SMS_PROVIDER` + `SMS_API_KEY` / `SMS_SENDER` | server | `adasms` turns on SMS through AdaSMS.ma (Moroccan, prepaid in MAD, about 0.49 MAD per segment). Off unless set: every message costs money. |
| `TWILIO_ACCOUNT_SID` / `TWILIO_AUTH_TOKEN` / `TWILIO_FROM` | server | The same SMS path through Twilio, about $0.2244 per segment to Morocco. `SMS_PROVIDER=twilio` chooses it. |

The model layer only sees messages the rules do not recognise, and its answer
can raise a verdict but never lower one. Measured on 19 Dec 2026 on the free
Workers AI tier: 1.7 s and about 4.1 Neurons per message, which is roughly 2,400
messages a day inside the 10,000-Neuron allowance. The design and the measured
numbers are in `docs/ai-layer.md`.

The client refuses to start when the two `VITE_` variables are missing, rather
than falling back to a hardcoded project.

## Deploying

Two targets, both from this repo:

- **Vercel (free, no card).** The client is a static build and the API runs as a
  serverless function: `api/index.ts` hands every `/api/*` request to the same
  Express app the local server uses, built by `createApiApp()` in `app.ts`.
  `vercel.json` sets the build command, the output directory and the SPA
  rewrite. Step by step, from a phone: `DEPLOY.md`.
- **A Node host (Render, Railway, Fly, a container).** `npm run build && npm start`
  runs `server.ts`, which serves the built client and the API on one port, with
  the port read from `PORT`. `render.yaml` describes it.

### Rate limiting, and what it does not do on Vercel

The limits in this repo (120 requests/minute across `/api`) are counted in a
`Map` in process memory. On a Node host
that is a real limit, per process. On Vercel it is not: each serverless instance
has its own memory, cold starts wipe it, and concurrent instances do not share
it. What survives is a limit per warm instance, which slows a single careless
client but will not stop a determined one.

The honest fix is a shared counter, not a bigger in-memory one. Options, in
order of effort: Vercel's own firewall rate limiting on the project, an Upstash
Redis counter with `@upstash/ratelimit` wrapped around the same middleware, or a
row in Supabase incremented per request. Until one of those is in place, treat
the limits as a speed bump.

### Verifying a deploy

`scripts/verify-post-deploy.mjs` checks the things that were green before a
deploy and must stay green after it: the service-worker version
(`sussbury-shell-v2`), the cache header on `/` (`no-cache`), the doors that must
stay shut (`/api/v1/sos` and `/api/v1/owner/dashboard` without a token, and the
owner dashboard as a normal account), the client bundle, `#0E7A52` in the CSS,
the green mark, and the family path end to end: invite, accept, a check, an SOS,
and the guardian seeing both the alert and the check.

No key lives in the repo. The two it needs come from the environment:

    SUSSBURY_URL=https://sussbury.vercel.app \
    SUPABASE_SERVICE_ROLE_KEY=... \
    node scripts/verify-post-deploy.mjs

`SUPABASE_URL` defaults to this project, and `SUPABASE_ANON_KEY` is read from the
app's own bundle when it is not set. The two accounts a run creates are
`sussbury.test` addresses, and they are deleted before it exits. Without the
service key the account rows print SKIP rather than PASS. The exit code is 1
when any check failed.

## The daily radar job

The scam radar runs on the app's own daily clock, next to the feed jobs: a
Vercel cron calls `/api/v1/internal/radar` at 03:20 UTC, `radar-run.ts` reads
the public Moroccan sources through the collector in `scripts/radar/`, and
writes what is new to `radar_candidates` in Supabase as unreviewed rows. The
radar grows without a deploy, and nothing reaches the app until a person
approves it.

It used to be a GitHub Actions workflow with its own secrets and a log branch.
It is not any more: the server already runs on a schedule and already holds the
service key in its environment, so a second pipeline only added two more places
for a secret to be missing.

### What it reads

`scripts/radar/sources.mjs` is the list, and every entry is a page anyone can
open in a browser: no login, no private group, no fake account, no key.

| kind | sources |
| --- | --- |
| news | Hespress (main feed plus its النصب and الاحتيال tag feeds), Aujourd'hui le Maroc, TelQuel, LesEco, Fes News (Arabic and English), Mamlakapress |
| regulator | AMMC press releases, two pages deep, where the "mise en garde" releases are; DGSSI |
| bank | Al Barid Bank newsroom, Crédit du Maroc fraud-awareness page |
| telegram | `t.me/s/nsaben7`, the public web preview of one Moroccan channel |

Seven Moroccan outlets were tried and left out because they refuse a plain
fetch (403): medias24, barlamane, yabiladi, moroccoworldnews, snrtnews, 2m.ma,
attijariwafabank.com. CIH Bank times out, le360 has no working feed, and DGSSI
answers curl but not this runtime's fetch, so it is marked optional: it is still
tried and still reported, but it cannot turn a healthy run red on its own.

### What it keeps

`scripts/radar/extract.mjs` decides. An item becomes a candidate when it is
about a scam (a strong word like نصب / arnaque / phishing, or a weak one like
تحذير only when the headline carries a link, an account or a message beside it),
when it is Moroccan or names Morocco, when it is under 45 days old, and when it
is more than a court report with no technique in it. Each candidate carries the
source's own title, one short excerpt, the technique type, the warning signs,
the steps to take, the source link and its date.

Two things are stripped before storage: contact details and links. One of the
Telegram channels republishes the phone numbers and handles of people it
accuses, and Sussbury's promise is that it does not carry that. A candidate says
what the technique is, never who is accused.

Nothing here publishes. A row arrives with `status = 'candidate'` and stays
there until a person approves it; the schema refuses `approved` without a
`reviewed_at`, so nothing can reach the app through a default value.

### What it needs

Nothing new. It reads `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` from the
same Vercel environment the API already uses, and it is called with the same
`CRON_SECRET` (or `INGEST_SECRET`) bearer the feed jobs use. The key is never
printed and never put in a URL that is logged.

### When it runs, and what a failure looks like

`20 3 * * *` UTC: 04:20 in Morocco (UTC+1), 03:20 during Ramadan (UTC+0), in
`vercel.json` beside the feed crons.

The function has sixty seconds, so the sources are read six at a time with a
fifteen-second budget each and a forty-five-second wall clock for the whole
run. A source that hangs is a line in the log, not a hung run: it is reported
as failed and the rest carry on. Nothing about the radar can stop the feed
jobs, which run in their own invocations.

The run is `ok` when the sources answered and the database took what was found,
`partial` when a required source did not answer but the rest did, and `failed`
when nothing answered, when nothing at all could be read, or when Supabase
refused a write. A quiet day with no new candidates is `ok`. Every run writes a
`radar_runs` row (sources answered, items read, candidates found, inserted) and
the handler answers with the same numbers, so the owner dashboard and the cron
log tell one story.

### Running it by hand

```bash
# the collector alone, no database: reads the sources and prints the candidates
node scripts/radar/collect.mjs --dry-run

# one source only, verbose
node scripts/radar/collect.mjs --dry-run --only ammc --verbose

# the same run the cron makes, through the server: every source, nothing written
curl -s "http://localhost:3000/api/v1/internal/radar?dry_run=1" \
  -H "Authorization: Bearer $CRON_SECRET" | jq '.radar.totals'

# two sources, for real
curl -s "http://localhost:3000/api/v1/internal/radar?sources=hespress_nsb,cdm" \
  -H "Authorization: Bearer $CRON_SECRET" | jq '.radar'
```


## Known dead weight

- `family_members` exists in the schema and is **not used** by the app: the
  circle is `profiles` (membership and `share_level`) plus `family_invites`
  (pending invitations). Do not build on `family_members`; it is left in place
  until after the current deploy settles, then dropped in its own migration.

## Architecture

```
app.ts                 The API as an Express app (createApiApp): auth, scan
                       pipeline, RDAP domain age
signals.ts             The scan's checks: blocklist feeds, typosquatting,
                       redirects, TLS, page content, and the verdict rule
server.ts              Local/Node entry: mounts that app, serves the client
api/index.ts           Vercel function: runs the same app for /api/*
src/App.tsx            App shell: the link checker, history and the tab frame
src/components/        FamilyShield, settings, notifications, auth pages,
                       history chart
src/fastScan.ts        Layer 1/2 heuristics: TLD, typosquatting, URL shape.
                       Kept as a library for the browser-side pre-check in
                       ROADMAP stage 1; the UI does not call it yet.
src/lib/supabase.ts    Supabase client (env driven, no hardcoded credentials)
src/lib/api.ts         Adds the signed-in user's token to API calls
src/lib/reasons.ts     Turns signal codes into one sentence per language
ai-judge.ts            The model layer: prompt, parsing, the merge rule
ai-judge-run.ts        One message through budget, cache, call and decision
ai-judge-store.ts      The answer cache and the daily allowance
family-alert.ts        The alert a dangerous scan raises by itself
scan-history.ts        What a scan row says, and the type it is recorded as
account-delete.ts      Deleting an account's rows, in an order a retry can finish
supabase_migration*.sql   Schema, then one file per later change: blocklists,
                       money reports, public reports, security hardening.
                       Apply them in filename order; all are safe to re-run.
```

Stack: TypeScript, React 19, Vite 6, Tailwind 4, Express 4, Supabase
(Postgres + Auth). Six UI languages including RTL Arabic.

### How the scan pipeline works

`POST /api/v1/scans/analyze` with a Supabase access token:

1. The bearer token is verified with Supabase, and the caller's `profiles` row
   is required (the signup trigger creates it).
2. The URL is validated (http/https only, no localhost, no embedded
   credentials, 2000 character ceiling).
3. A `scan_history` row is written with `processing_status = queued`, then
   flipped to `processing`.
4. The checks run in this order, each with a timeout:
   1. Sussbury's own `threat_entries` table, which the daily crons fill from the
      `threat_sources` rows that are enabled *and* whose licence permits
      commercial use. One indexed lookup, and it does not depend on a third
      party being up. The lookup tries the exact URL, the host, and, for a
      domain feed, the registrable parent of the host, so a listed
      `listed-domain.tk` covers `secure.listed-domain.tk`. Every source we run
      has to have reported inside the freshness window: one failing feed makes
      the table stale rather than being covered by another feed's success. When
      the table is stale or empty the scan says the blocklist check did not run.
   2. DNS, then URLhaus when `URLHAUS_AUTH_KEY` is set (a live API lookup, not a
      feed).
   3. The RDAP registration date.
   4. Typosquatting against the brand list.
   5. The page itself: the redirect chain, TLS, password or card fields, and any
      cross-origin form.
5. A feed that fails is listed in `sourcesFailed` and the scan says so; it is
   never counted as clean. A page that cannot be opened is reported as
   unchecked, not as safe.
6. The verdict is one rule over the signals that ran: any high-severity signal
   makes it `dangerous`, a medium one makes it `suspicious`, otherwise `safe`.
   The risk score is the same merge, 0 to 100.
7. Evidence rows are written to `scan_evidence` with one row per signal code,
   and `scan_history` is updated to `completed`.
8. `process_scan()` opens an `incident_cases` row and a `notifications` row for
   flagged scans.
9. The response carries the verdict, the risk score, the signal list with its
   codes and parameters, which feeds answered, and the incident/notification
   ids. The app renders one localized sentence per code.

Domain registration age is measured separately: `GET /api/v1/domain-age`
resolves the domain through RDAP with a 3.5 s timeout and caches hits for a day
and misses for an hour. When the registry cannot be reached the answer is
`status: "unknown"`; no age is invented and nothing is scored.

### API surface

| Route | Auth | Notes |
| --- | --- | --- |
| `GET /api/v1/system/supabase-health` | none | Connectivity probe. |
| `POST /api/v1/scans/analyze` | Supabase user | The scan pipeline: `url`, `message` or `wallet`, with `fromPicture` when the content was read out of an image. |
| `GET /api/v1/domain-age` | none (rate limited) | RDAP registration age. |
| `GET /api/v1/threat-filter` | none | The offline blocklist as a Bloom filter, versioned by the last good ingest. |
| `POST /api/v1/money/check` | Supabase user | Report count, dates and reasons for a number or an account. |
| `POST /api/v1/money/report` | Supabase user | Files one report. One per account per value. |
| `POST /api/v1/feedback` | Supabase user | The consent-gated correction from the result card. Writes nothing without consent. |
| `GET /api/v1/learning/export` | owner allowlist | The feedback corpus as JSONL. |
| `POST /api/v1/account/delete` | Supabase user | Deletes the account's data, then the sign-in. Refuses rather than half-deleting. |
| `GET /api/v1/owner/dashboard` | admin role + `OWNER_EMAILS` | The owner figures. |
| `GET /api/v1/internal/ingest/:source` | `CRON_SECRET` | Feed crons, one per source. |
| `GET /api/v1/internal/verify-brands` | `CRON_SECRET` | Monthly re-check of proven brand domains. |
| `POST /api/read-image` | Supabase user | OCR and QR reading for a picture check (its own Vercel function). |
Rate limits are per IP: 120 requests/minute across `/api`.

The Gemini proxy, the Safe Browsing lookup and the enterprise API routes are
gone. The first two existed only to reach Google; the enterprise routes were
never called by the app and every one of them answered with a Gemini call, so
they went with the client. The `enterprise_api_keys` table stays in the
migration untouched. If the enterprise API comes back, it should sit on the
signal layer in `signals.ts` rather than on a model.

### Security notes

- Row level security is on for every table. Users read their own rows; a
  guardian reads the rows of seniors linked to them.
- Enterprise keys are stored as SHA-256 hashes. The plaintext key is returned
  once, at creation, and never again.
- CORS is an allowlist read from `CORS_ALLOWED_ORIGINS`. There is no wildcard.
- No secret is committed. `.env` is git-ignored and `.env.example` holds names
  only.

## What is real

Everything the app shows is measured or clearly marked:

- The verdict, risk score, reasons and next steps come from the scan pipeline.
- The history tab reads `scan_history` rows; the chart is built from those rows.
- The family tab reads the profiles linked to the signed-in guardian and the
  `family_alerts` rows recorded for them. Nobody is seeded: an empty circle
  shows an empty state.
- The guardian report is assembled from the recorded alerts only, in the app,
  with no model in the path.
- The one simulation left is the "simulate a scam message" button in the family
  view, and it is labelled as a simulation.

The fabricated surfaces this app used to ship (a live threat feed built from
templates, seeded campaigns, fixed trend numbers, a hash-derived domain age)
are gone.

## Known gaps

- `src/fastScan.ts` is not called from the UI yet: the server pipeline is what
  runs. The heuristics are kept for the browser-side pre-check described in
  `ROADMAP.md`.
- The blocklists are fetched on first use and cached for an hour. A feed that
  is down makes the scan say so; it does not make the link look clean.
- `src/lib/reasons.ts` covers every signal code the server emits. A code with no
  sentence is dropped from the list rather than shown raw, so a new code needs a
  line there.
- The family alert reaches the guardian's account inside the app. There is no
  push, SMS or email channel yet, so a guardian who never opens the app does not
  hear about it.
- The feed licences are settled, in the database and in the code.
  `supabase_migration_feed_licences_enforced.sql` records what each feed's own
  terms allow, and a source is read only when `commercial_use` is `allowed` or
  `conditional`: the `enabled` flag alone is not enough, so a later migration
  cannot bring a forbidden feed back into the scan by flipping a flag. OpenPhish,
  Phishing Army, URLhaus and StevenBlack are off and their rows are deleted.
  destroylist's Primary Live and Primary Content files replace the freshness
  OpenPhish was providing: a live-list hit counts as medium (a domain that
  resolves is not a page that was caught), a content-verified hit counts as
  high, and a medium hit raises a verdict to suspicious but never carries it to
  dangerous on its own. destroylist's Community files are never ingested. Each
  source may carry a `fallback_url`, and the run records which host served it.
