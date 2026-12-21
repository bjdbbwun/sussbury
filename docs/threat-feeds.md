# Threat feeds, and the day this earns money

Settled on 20 December 2026, before the first paid day, not after.

## The rule

Sussbury reads a feed only when that feed's own terms permit commercial use.
The rule lives in one column: `threat_sources.commercial_use`, with four values.

| Value | Read? | Meaning |
| --- | --- | --- |
| `allowed` | yes | The publisher grants commercial use in writing. |
| `conditional` | yes | Commercial use is granted under conditions we meet (credit the source, link the licence, share adaptations alike). |
| `forbidden` | no | The terms exclude commercial use, or the data is no longer published. |
| `unconfirmed` | no | No grant could be found, so it is treated as no grant. |

`enabled` is a second, narrower flag: it says whether the source is switched on
today. It is not the gate. Both `app.ts` selections, the scan lookup and the
ingest, filter on `commercial_use`, so a migration that sets `enabled = true` on
a forbidden feed cannot put it back in the scan path. That is the whole point of
having two columns.

## What runs now

| Source | Terms | Weight |
| --- | --- | --- |
| `phishtank` | PhishTank Terms of Use: the data, including the API, is available for commercial use without charge. | high |
| `cert_polska` | CERT Polska Warning List: any purpose, including commercial, no warranty. | high |
| `spam404` | CC BY-SA 4.0, (c) 2021 Spam404. Commercial use allowed; credit the source, link the licence, share adaptations alike. The licence sits in a directory called `LICENSE.md`, which is why an earlier read of the repository said it had none. | high |
| `destroylist` | MIT, (c) 2019 PhishDestroy. Its copyright page releases the data and any database rights on the same terms, and asks for credit. | medium |
| `destroylist_verified` | Same, for the subset where the phishing page was fetched and confirmed. | high |
| `phishing_database` | MIT, (c) 2018-2025 Mitchell Krog, Nissar Chababy and Phishing.Database Contributors. Commercial use permitted; keep the notice. | medium |

Weight is the severity the hit carries. A blocklist hit is external evidence,
which is what can carry a verdict to dangerous on its own, so the weight is the
difference between "this is a scam" and "this is worth a second look".

destroylist's Primary Live file is about 129k domains that answer in DNS. Every
live site answers in DNS, so a hit there is a lead: it raises the verdict to
suspicious and no further. Its Primary Content file holds about 27k domains
where the phishing page itself was fetched and confirmed, and that keeps the
full weight.

Both are read from the raw GitHub host first, with the project's jsDelivr URL as
`fallback_url`. Measured at 16:18 UTC on 20 Dec 2026, the CDN copy was generated
2026-12-19 23:17 UTC with 129,405 domains while the raw copy was generated
2026-12-20 11:17 UTC with 129,542: twelve hours is the freshness the feed was
taken for. The CDN is the fallback because it is what the project recommends
against a 429, and one request a day is not the load that causes one. Every run
records the url that served it in `threat_feed_runs.served_from`, so the log
tells freshness from the host.

## Phishing.Database, added 21 December 2026

What replaced the freshness OpenPhish took with it when it left on 20 December.
It does not restore the freshness: it is a list, and lists lag. What it does
restore is breadth, and almost none of it overlaps what we already hold.

- Source: `https://phish.co.za/latest/phishing-domains-ACTIVE.txt`, the file the
  project's own README names as its official download. Single origin, no mirror,
  and the host rate-limits downloads: one pull a day, no retry loop.
- Licence: MIT, quoted in the migration. The project states it in its `LICENSE`
  file; that is the line we hold them to.
- Provenance, as the project describes itself: community-reported through
  `github.com/Phishing-Database/phishing`, reviewed by named Community
  Safekeepers, and every entry retested for liveness with PyFunceble before it
  reaches an ACTIVE file. It names no upstream feed and does not describe itself
  as an aggregator, which is the thing that ruled out Phishing Army.
- Measured 21 Dec 2026: 393,401 entries, 10,055 of them already in the table,
  383,346 new.
- Weight: medium, like destroylist's DNS-verified file. It is community-reported
  and liveness-tested, not page-confirmed per entry, and its issue tracker is
  full of false-positive reports, so a hit raises a verdict to suspicious and
  never carries one to dangerous alone. `LEAD_ONLY_FEEDS` in `signals.ts` holds
  that decision.

Two entries are dropped at ingest because a domain-kind listing for a shared
platform condemns everyone who uses it: `sites.google.com` and
`123formbuilder.com`. `SHARED_PLATFORM_HOSTS` in `ingest.ts` is that list, and a
test keeps it in step with the free-host and form-endpoint lists in `signals.ts`.
A listing for one specific page on a free host, `one-scam.weebly.com`, is kept:
that is a claim about a page.

One listed domain is a real Moroccan site: `2m.ma`, the television channel. It
stays in the list because we do not curate other people's feeds by hand, and a
hit there reads "suspicious" rather than "dangerous" because of the weight. It
belongs upstream as a false-positive report.

**Order matters when this row goes live.** `app.ts` treats a source with no
successful run as stale, and one stale source makes the whole table stale, which
makes every scan answer "could not verify". Apply the migration, deploy, and
call `/api/v1/internal/ingest/phishing_database` in the same window, before any
real traffic. The cron entry in `vercel.json` exists for the days after.

## How a lookup matches

1. The exact URL, normalised.
2. The host, as an entry of its own.
3. For a domain-kind feed only, the parents of the host down to the registrable
   domain: a listed `listed-domain.tk` covers `secure.login.listed-domain.tk`.
   Never above the registrable domain, so `co.uk` is not a key, and never for a
   URL or hosts feed: those reported one page or one host, and widening them is
   the mistake that once made `google.com` a known-bad domain.

## Freshness

Every source we run has to have a successful pull inside the window
(`THREAT_TABLE_MAX_AGE_HOURS`, 36). Reading only the newest successful run
across the whole table let one small feed keep it looking fresh while the
biggest one failed every day. A source with no successful run yet counts as
stale, which is what a feed added minutes ago is: until its first pull lands,
every scan says the blocklist check did not run rather than trusting a table
that is missing a feed.

**Never ingested: destroylist's Community files.** They aggregate other
people's feeds, and OpenPhish is among them.

## What was switched off, and what happened to its rows

| Source | Terms | Why it is off |
| --- | --- | --- |
| `openphish` | Non-commercial use only, product development named explicitly. | Forbids the use we would make of it. |
| `phishing_army` | Aggregator. Its own terms add nothing and grant no rights over upstream data, and its published list mixes sources including OpenPhish. | Tainted upstream, and no per-entry attribution to hold the OpenPhish rows back. |
| `urlhaus` | abuse.ch: free for non-commercial use, commercial use needs a paid subscription. The file export retired on 21 Oct 2026 (410). | Both. |
| `stevenblack` | MIT for the build code, not the data. One upstream list permits non-commercial use only. | The merged file carries that limit. |

Their `threat_entries` rows are deleted, not left dormant. Switching a source
off while its rows still answer lookups is not switching it off.

The file that does this is `supabase_migration_feed_licences_enforced.sql`. It
is safe to re-run, and it supersedes the intent of both
`supabase_migration_feed_licences.sql` (switched the feeds off) and
`supabase_migration_blocklists.sql` (seeded three of them back on). Run it after
them; it is the one that stands.

## The code that reads them

`ingest.ts` (parsing and the licence gate, `isCommerciallyUsable`), `app.ts`
(`/api/v1/internal/ingest`, and the scan's `lookupThreatTable`), and the
`threat_sources` table. Adding a feed is a row, plus a licence read that
justifies the value in its `commercial_use` column.
