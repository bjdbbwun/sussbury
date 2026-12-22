# The system doctor (the fourth algorithm)

The three algorithms before it judge what a person was sent: the shape of a
message, the fingerprint of a page, the family a domain belongs to. This one
judges the system that does the judging.

It exists because of one number. In the owner's own history, 81 checks had been
made and 20 of them ended "could not be verified" — a quarter of the product's
answers were no answer at all, and nobody had seen it. The app was not lying: it
honestly said it could not decide. Nothing was measuring how often that happened,
or why.

## What it reads

One call, `doctor_snapshot(days)` (`supabase_migration_doctor.sql`), returns a
snapshot: the licensed sources, their runs, the entry count per source, the scan
window by verdict and content type, the evidence titles behind every unanswered
check, the rows stuck mid-flight, the storage statistics and the ten most-called
statements. `system-doctor.ts` turns that snapshot into a report. `npm run
doctor` prints it.

## The five families, their rules, and where each rule comes from

| Family | What it measures | Rule | Why that number |
| --- | --- | --- | --- |
| Lists | Last successful load per licensed source, entries, alerts | Stale past **36h** | `THREAT_TABLE_MAX_AGE_HOURS` in `ingest.ts`, the same rule the scan path applies. A doctor with its own number would contradict the engine. |
| | Entry count collapse | **Below half** the median of the last three loads | Measured: four consecutive destroylist loads moved by 0.2% (129,541 / 129,448 / 129,258). Half is not a list shrinking, it is our parser breaking. |
| Unanswered | Share of completed checks that ended "could not verify", split by cause | Ours: any → warning, **5%** → critical | 5% is one check in twenty. Under it a card now and then says "could not verify"; over it the answer stops being an answer. The content's own share (a dead domain, a login wall, a file) is reported and not judged. |
| Self test | A frozen sample of real known-good and known-bad inputs, replayed | Any verdict that moved | No threshold: a changed verdict on a fixed input is the alarm. |
| Registry | Live RDAP and TLS on 20 domains from the unanswered checks | Any failure → warning, **25%** → critical | Four independent registries do not fail together. "No RDAP service for this TLD" and "not registered" are not failures: `.ma` has no service at all and WHOIS covers it. |
| Infrastructure | Database reachability, latency, slow statements, stuck rows, tables that never delete | **1s** per round trip, **50+ calls** for a slow statement, **10 min** stuck | A scan makes at least six round trips inside a 60-second function (`vercel.json`), so a second each is six seconds before any network work. A row stuck ten minutes is ten times the function's own limit. |

## The result

One state, then the reason, then what to do:

- **سليمة** — all five families measured and passed.
- **فيها مشكلة** — at least one warning.
- **فيها مشكلة خطيرة** — at least one failure.
- **لم نستطع القياس** — nothing failed, but something was not measured.

The last one is the point. A family that was not measured never reads as healthy,
and the report's headline says so before anything else.

The exit code is the state (`0` healthy, `1` degraded, `2` critical, `3` could
not measure), so a cron can act on it without parsing words.

## What it found on 22 December 2026, 22:50 UTC

- **A licensed source that has never produced a row.** `ct_brand` is enabled, and
  neither the delta worker nor the certificate sweep has written a single entry
  or a single run. The worker is deployed (`worker/wrangler.toml` says so) and
  has never logged a cycle.
- **22 of 1,371 completed checks ended unanswered for our reason** — a listing we
  could not check, or a page we could not open. 1.6%, a warning.
- **The self test caught two live defects**: a listed phishtank page on Google
  Docs coming back "could not verify" instead of dangerous, and the largest
  Moroccan bank's own site coming back "could not verify" behind its bot check.
  Both are fixed on `fix-brand-ownership`. A third stayed: `cih-bank.com`, a
  lookalike of a Moroccan bank, is called **safe** when no feed lists it.
- **`process_scan` averages 2.7s over 158 calls** (max 7.4s) inside the scan
  request path.
- **Two rows stuck in `queued` since 22 July**, and two tables (`audit_logs`,
  `research_observations`) that have never had a row deleted.

## What it is not

It does not fix anything, and it does not page anyone. It measures, attributes
each cause to the side that owns it, and says what to do. Wiring it to a cron and
a notification is a separate step, and it needs no new screen.
