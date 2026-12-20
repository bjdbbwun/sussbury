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

Weight is the severity the hit carries. A blocklist hit is external evidence,
which is what can carry a verdict to dangerous on its own, so the weight is the
difference between "this is a scam" and "this is worth a second look".

destroylist's Primary Live file is about 129k domains that answer in DNS. Every
live site answers in DNS, so a hit there is a lead: it raises the verdict to
suspicious and no further. Its Primary Content file holds about 27k domains
where the phishing page itself was fetched and confirmed, and that keeps the
full weight. Both are read from jsDelivr, which the project recommends; the raw
GitHub host returns 429 under load.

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
