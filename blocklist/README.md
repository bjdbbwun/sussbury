# Sussbury scam number list

One file, plain CSV, for any app that blocks or labels calls. No key, no API, no
library to read it.

- Raw file: `https://raw.githubusercontent.com/bjdbbwun/sussbury/main/blocklist/list.csv`
- Rebuilt by a GitHub Action every six hours, and committed only when the content changes.
- The copy in this repository is a snapshot. **Poll the raw URL for current data.**

## Format

```
number,severity,category,report_count,distinct_installations,sources
+17194528970,3,robocall,715,0,fcc
+212612345678,2,scam,2,2,sussbury
+33162*,2,telemarketing,4,0,france-telemarketing
```

| Column | Meaning |
| --- | --- |
| `number` | E.164 (`+` and country code, no spaces), or a prefix ending in `*` that matches every number starting with it |
| `severity` | `2` ring and warn, `3` block before it rings, `5` critical |
| `category` | `spam`, `scam`, `telemarketing`, `robocall` |
| `report_count` | how many separate reports we hold for this number |
| `distinct_installations` | how many different devices reported it; `0` when the source cannot tell |
| `sources` | the ids of the sources that contributed, joined with `+` |

Lines starting with `#` are comments. The header line is written every time.

## Why the counts are there

A number reported ten times by one person is not the same as a number reported
once by ten different phones. `report_count` and `distinct_installations` are
the evidence; `severity` is only our summary of it, and a consumer is free to
ignore it and apply its own threshold.

## How a severity is decided

- `5` is reserved and nothing is published at it yet.
- `3` (block): ten or more reports, or three or more distinct installations.
- `2` (warn): at least one report.
- Nothing is published below one report.

Two rules override the counts, because a false block costs someone a real call:

- **Toll-free numbers are never published at severity 3.** A toll-free number is
  a line a business publishes; complaints about it are capped at `2`.
- **Official numbers never enter the list.** The app that consumes this file
  keeps its own registry of numbers institutions publish, and checks it before
  this list. A number in that registry is never blocked, whatever this file says.

## Sources, and what each one is

| id | Where the numbers come from | Licence | Used |
| --- | --- | --- | --- |
| `fcc` | FCC Consumer Complaints: Unwanted Calls, `opendata.fcc.gov` dataset `vakf-fz8e`, aggregated by caller number. US only. Complaints are unverified: they say someone complained, not that the number is guilty. | US government public data, redistributable | yes |
| `oros42` | `github.com/Oros42/phone-blacklist`, French spam numbers. | Unlicense | yes |
| `sussbury` | Reports filed by Sussbury users, one row per number in the `money_reports` table. A number reaches `3` only on three or more distinct reporters. | Sussbury's own data | when the bot has a key (see below) |

Checked and **not** used:

| Source | Why not |
| --- | --- |
| `nathanu98/ScammerPhoneNumbers` | No licence file. Nothing in the repository grants redistribution. |
| `Shalom-Karr/AI-Number-Blocklist` | No licence file. The README invites downloading the list, which is not a licence to republish it. |
| `SysAdminDoc/CallShield` `data/list_catalog.json` | The catalogue itself is MIT, but the lists it points at are GPL-2.0, GPL-3.0 and CC BY-NC-SA. Redistributing them inside this file would put a copyleft or non-commercial term on everything here. |
| `souzangar/spamtel` | Unlicense, but the file gives an Algerian city code and a national number with no country prefix, and the mapping cannot be stated with confidence. A number guessed into the wrong country is worse than a number missing. |
| `dmkjr/stop-the-junk-feed` | Its licence is `NOASSERTION`, so its data cannot be republished here. Its **schema** is what this file copies: `report_count` and `distinct_installations` are its idea. |
| The leaked Moroccan number dump | Stolen personal data. Not a dataset, and not touched. |

## Adding Sussbury's own reports

The bot reads reports from Supabase when these repository secrets exist:

- `SUSSBURY_SUPABASE_URL`
- `SUSSBURY_SUPABASE_SERVICE_KEY`

Without them the build still runs, from the public sources only. The key is read
only by the action and is never written into `list.csv`.

## What this file is not

- It is not a verdict about a person. A number is a line, and lines are spoofed.
- It is not complete. A number that is not here is a number we hold nothing
  about, which is not the same as a safe number.
- It is not a substitute for the app's own official-number registry, which wins.
