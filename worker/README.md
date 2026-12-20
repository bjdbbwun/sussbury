# sussbury-watch

A Cloudflare Worker on a Cron Trigger that keeps `threat_entries` fresh without
anyone opening the app. It has no HTTP route and no `fetch` handler, so it is
not reachable from the internet: the only way it runs is the schedule.

## What one cycle does

1. **destroylist Primary delta.** Fetches
   `phishdestroy/destroylist`'s `hotlist.json` from the `dist` branch — the
   domains added or removed in the last two days — and reads `primary.added`
   only. The Community files are never read, per
   `supabase_migration_feed_licences_enforced.sql`. New hosts are inserted into
   `threat_entries` as `source='destroylist', kind='domains'` with
   `resolution=ignore-duplicates`, so a domain already listed is left alone
   instead of being written twice.
2. **Certificate Transparency sweep, every fifth cycle.** One brand alias from
   `brand_registry` is queried against `crt.sh`; certificate names only, no host
   is ever fetched. A name is stored only when its registrable domain carries
   the brand *and* a lure word (`attijariwafa-secure.com`, `cih-bank-login.xyz`)
   and is not one of the brand's own domains. Rows go in as
   `source='ct_brand'`.
3. **Brand backfill.** 500 rows that predate the `brand` column are tagged in
   place each cycle, newest first. No new row, no new source.
4. **One row per feed step in `threat_feed_runs`** with `fetched` and `written`,
   so every cycle's new-domain count is on the record. The scan path reads that
   table for freshness, so a Worker that stops running makes the table go stale
   and scans say so instead of trusting old data.

Brand matching is a port of `moroccanBrandInHost()` from `moroccan-brands.ts`,
and reads `brand_registry` so the two lists cannot drift apart silently.

## Secrets

| Name | Where it comes from |
| --- | --- |
| `SUPABASE_URL` | the project URL (`https://<ref>.supabase.co`) |
| `SUPABASE_SERVICE_ROLE_KEY` | the service_role key, server-side only |

Nothing else is stored in the code, and there is no token in this repository.
Both are Worker secrets:

```
npx wrangler secret put SUPABASE_URL --name sussbury-watch
npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY --name sussbury-watch
```

## Licence gate

Before reading a feed the Worker checks that source's row in `threat_sources`:
it must be `enabled` and its `commercial_use` must be `allowed` or
`conditional`. That is the same rule `app.ts` applies to lookups, and it is why
`urlscan_brand` sits in the table switched off: urlscan.io's terms say
commercial use needs written permission, which we do not have. Switching a
source on later is one `UPDATE`, no redeploy.

## What it is not

It does not replace the daily full pulls (`vercel.json` crons). Those write the
whole list once a day; this Worker only carries the delta between them, so the
table is minutes old instead of a day old.
