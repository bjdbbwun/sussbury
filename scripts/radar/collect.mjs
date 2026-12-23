#!/usr/bin/env node
// The daily scam-radar collector.
//
// Reads the public sources in sources.mjs, keeps what is about a scam aimed at
// Morocco, turns each one into an unreviewed row in `radar_candidates`, and
// writes a run log the workflow commits. It never publishes: `status` is always
// 'candidate', and the radar screen reads only what a person approved.
//
// Run by .github/workflows/radar-daily.yml. By hand:
//   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/radar/collect.mjs
//   node scripts/radar/collect.mjs --dry-run          # no database, prints what it found
//
// Exit codes, because a silent empty run is the failure mode that matters:
//   0  the run happened and the database took what it found
//   1  the run failed: too few sources answered, nothing was read, or a write failed
//   2  the run could not start: a required secret is missing
//
// Secrets come from the environment only (GitHub Actions secrets in CI). The
// service-role key is never printed, never written to the run log, and never
// put in a URL.

import { writeFileSync, mkdirSync, realpathSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { SOURCES } from './sources.mjs';
import { buildCandidate, parseSource, relevance } from './extract.mjs';

const UA = 'SussburyRadarBot/1.0 (+https://sussbury.vercel.app; public-data collector)';
const FETCH_TIMEOUT_MS = 25_000;
const INSERT_BATCH = 50;

function parseArgs(argv) {
  const args = {
    dryRun: false,
    out: process.env.RADAR_LOG_PATH || '/tmp/radar-run.json',
    minSourcesOk: Number(process.env.RADAR_MIN_SOURCES_OK || 3),
    only: [],
    verbose: false,
    limit: 0,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--dry-run') args.dryRun = true;
    else if (arg === '--verbose') args.verbose = true;
    else if (arg === '--out') args.out = argv[++i];
    else if (arg === '--min-sources-ok') args.minSourcesOk = Number(argv[++i]);
    else if (arg === '--only') args.only = String(argv[++i]).split(',').map((s) => s.trim()).filter(Boolean);
    else if (arg === '--limit') args.limit = Number(argv[++i]);
    else if (arg === '--help' || arg === '-h') {
      console.log('usage: collect.mjs [--dry-run] [--out FILE] [--min-sources-ok N] [--only id,id] [--limit N] [--verbose]');
      process.exit(0);
    } else {
      console.error(`unknown argument: ${arg}`);
      process.exit(2);
    }
  }
  return args;
}

async function fetchText(url, attempt = 1) {
  const response = await fetch(url, {
    redirect: 'follow',
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    headers: {
      'user-agent': UA,
      accept: 'application/rss+xml, application/xml, text/xml, text/html;q=0.9, */*;q=0.8',
      'accept-language': 'ar,fr;q=0.9,en;q=0.8',
    },
  });
  if (!response.ok) {
    // One retry on the codes that mean "try again", never on a 403: a site that
    // refuses us once will refuse us again, and retrying it is how a collector
    // gets an IP blocked.
    if (attempt === 1 && (response.status === 429 || response.status >= 500)) {
      await new Promise((resolve) => setTimeout(resolve, 2000));
      return fetchText(url, 2);
    }
    throw new Error(`HTTP ${response.status}`);
  }
  return response.text();
}

function supabaseConfig() {
  const url = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!url || !key) {
    console.error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set (GitHub Actions secrets in CI).');
    process.exit(2);
  }
  return { url, key };
}

/**
 * Insert candidates and return the rows the database actually kept.
 *
 * `resolution=ignore-duplicates` makes the dedupe the database's job: the
 * unique index on dedupe_key is the only thing that decides what is new, so a
 * run that overlaps yesterday's, or a source that repeats an item, cannot
 * create a second row. `return=representation` then gives back only the rows
 * that were inserted, which is what the run log reports as new.
 */
export async function insertCandidates(rows, config, fetchImpl = fetch) {
  const inserted = [];
  for (let i = 0; i < rows.length; i += INSERT_BATCH) {
    const batch = rows.slice(i, i + INSERT_BATCH);
    const response = await fetchImpl(`${config.url}/rest/v1/radar_candidates?on_conflict=dedupe_key`, {
      method: 'POST',
      headers: {
        apikey: config.key,
        authorization: `Bearer ${config.key}`,
        'content-type': 'application/json',
        prefer: 'resolution=ignore-duplicates,return=representation',
      },
      body: JSON.stringify(batch),
      signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok) {
      const body = await response.text().catch(() => '');
      throw new Error(`radar_candidates insert failed: HTTP ${response.status} ${body.slice(0, 300)}`);
    }
    const written = await response.json();
    if (Array.isArray(written)) inserted.push(...written);
  }
  return inserted;
}

export async function insertRun(run, config, fetchImpl = fetch) {
  const response = await fetchImpl(`${config.url}/rest/v1/radar_runs`, {
    method: 'POST',
    headers: {
      apikey: config.key,
      authorization: `Bearer ${config.key}`,
      'content-type': 'application/json',
      prefer: 'return=minimal',
    },
    body: JSON.stringify(run),
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) {
    const body = await response.text().catch(() => '');
    throw new Error(`radar_runs insert failed: HTTP ${response.status} ${body.slice(0, 300)}`);
  }
}

function log(args, message) {
  if (args.verbose) console.error(message);
}

/**
 * Read one source, following `pages` when the source is paginated.
 *
 * AMMC's press-release listing shows its ten newest releases per page, and the
 * warning releases the radar wants are older than that, so one page was enough
 * to miss every "mise en garde" the authority had published. A page that fails
 * is only fatal when no other page of the same source returned anything.
 */
async function readSource(source) {
  const urls = source.pages && source.pages > 1
    ? Array.from({ length: source.pages }, (_, index) => `${source.url}${source.url.includes('?') ? '&' : '?'}page=${index}`)
    : [source.url];
  const items = [];
  let firstError = null;
  for (const url of urls) {
    try {
      const body = await fetchText(url);
      items.push(...parseSource(body, source));
    } catch (error) {
      firstError = firstError || error;
    }
  }
  if (items.length === 0 && firstError) throw firstError;
  return items;
}

async function run() {
  const args = parseArgs(process.argv.slice(2));
  const startedAt = new Date();
  const config = args.dryRun ? null : supabaseConfig();
  const sources = args.only.length ? SOURCES.filter((s) => args.only.includes(s.id)) : SOURCES;

  const sourceResults = [];
  const candidates = [];
  const seenKeys = new Set();

  for (const source of sources) {
    const started = Date.now();
    const result = {
      id: source.id,
      name: source.name,
      kind: source.kind,
      url: source.url,
      optional: Boolean(source.optional),
      ok: false,
      items: 0,
      candidates: 0,
      skipped: {},
      error: null,
    };
    try {
      const items = await readSource(source);
      result.items = items.length;
      const cap = args.limit || source.max_items || items.length;
      // The cap counts candidates, not raw items. A listing page puts its
      // newest entries first and those are often not about a scam at all, so
      // capping before the filter was how the AMMC's own "mise en garde"
      // releases kept falling off the end of the list.
      for (const item of items) {
        if (result.candidates >= cap) break;
        const check = relevance(item);
        if (!check.ok) {
          result.skipped[check.why] = (result.skipped[check.why] || 0) + 1;
          continue;
        }
        const candidate = buildCandidate(item);
        // Two sources carrying the same story produce one candidate.
        if (seenKeys.has(candidate.dedupe_key)) {
          result.skipped['duplicate in this run'] = (result.skipped['duplicate in this run'] || 0) + 1;
          continue;
        }
        seenKeys.add(candidate.dedupe_key);
        candidates.push(candidate);
        result.candidates += 1;
      }
      result.ok = true;
    } catch (error) {
      result.error = error instanceof Error ? error.message : String(error);
      log(args, `  ${source.id}: ${result.error}`);
    }
    result.duration_ms = Date.now() - started;
    sourceResults.push(result);
    console.error(
      `${result.ok ? 'ok  ' : 'FAIL'} ${source.id.padEnd(18)} items=${String(result.items).padStart(3)} candidates=${String(result.candidates).padStart(2)} ${result.error || ''}`,
    );
  }

  const sourcesOk = sourceResults.filter((r) => r.ok).length;
  // A source marked optional is read and reported but never decides the run's
  // outcome: DGSSI answers curl and refuses this runtime, and a known-flaky
  // source should not turn a healthy run red every single day.
  const required = sourceResults.filter((r) => !r.optional);
  const requiredOk = required.filter((r) => r.ok).length;
  const itemsSeen = sourceResults.reduce((sum, r) => sum + r.items, 0);
  const finishedAt = new Date();

  let inserted = [];
  let writeError = null;
  if (!args.dryRun) {
    try {
      inserted = await insertCandidates(candidates, config);
    } catch (error) {
      writeError = error instanceof Error ? error.message : String(error);
    }
  }

  // The run is only 'ok' when the sources answered *and* the database took what
  // was found. Anything else is a failure the workflow has to show in red.
  let status = 'ok';
  const reasons = [];
  if (writeError) {
    status = 'failed';
    reasons.push(writeError);
  }
  if (sourcesOk === 0) {
    status = 'failed';
    reasons.push('no source answered');
  } else if (requiredOk < args.minSourcesOk) {
    status = 'failed';
    reasons.push(`only ${requiredOk} of ${required.length} required sources answered (need ${args.minSourcesOk})`);
  }
  if (itemsSeen === 0) {
    status = 'failed';
    reasons.push('no items were read from any source');
  } else if (status === 'ok' && required.some((r) => !r.ok)) {
    status = 'partial';
  }

  const runLog = {
    started_at: startedAt.toISOString(),
    finished_at: finishedAt.toISOString(),
    status,
    reasons,
    dry_run: args.dryRun,
    git_sha: process.env.GITHUB_SHA || null,
    run_url: process.env.GITHUB_RUN_ID
      ? `${process.env.GITHUB_SERVER_URL || 'https://github.com'}/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID}`
      : null,
    totals: {
      sources: sourceResults.length,
      sources_ok: sourcesOk,
      sources_failed: sourceResults.length - sourcesOk,
      items_seen: itemsSeen,
      candidates: candidates.length,
      inserted: args.dryRun ? 0 : inserted.length,
      duplicates: args.dryRun ? 0 : candidates.length - inserted.length,
    },
    sources: sourceResults,
  };

  mkdirSync(dirname(args.out), { recursive: true });
  writeFileSync(args.out, `${JSON.stringify(runLog, null, 2)}\n`);

  if (args.dryRun) {
    // stdout stays a single JSON array so a dry run can be piped into jq; the
    // human summary goes to stderr.
    console.log(JSON.stringify(candidates, null, 2));
  }

  // The same row the run log carries, so the app's owner dashboard can show the
  // radar's health without reading the repository.
  if (!args.dryRun && !writeError) {
    try {
      await insertRun(
        {
          started_at: runLog.started_at,
          finished_at: runLog.finished_at,
          status: runLog.status,
          sources_ok: sourcesOk,
          sources_failed: runLog.totals.sources_failed,
          items_seen: itemsSeen,
          candidates: candidates.length,
          inserted: inserted.length,
          error: reasons.length ? reasons.join('; ').slice(0, 800) : null,
          run_url: runLog.run_url,
        },
        config,
      );
    } catch (error) {
      status = 'failed';
      const message = error instanceof Error ? error.message : String(error);
      reasons.push(message);
      runLog.status = status;
      runLog.reasons = reasons;
      writeFileSync(args.out, `${JSON.stringify(runLog, null, 2)}\n`);
      console.error(message);
    }
  }

  const summary = [
    `radar run: ${status}`,
    `${sourcesOk}/${sourceResults.length} sources answered, ${itemsSeen} items read, ${candidates.length} candidates, ${args.dryRun ? 'dry run' : `${inserted.length} new`}`,
    ...reasons.map((reason) => `- ${reason}`),
    ...sourceResults.filter((r) => !r.ok).map((r) => `- ${r.id}: ${r.error}`),
  ].join('\n');
  if (args.dryRun) console.error(summary);
  else console.log(summary);

  if (process.env.GITHUB_STEP_SUMMARY) {
    const table = sourceResults
      .map((r) => `| ${r.ok ? 'ok' : '**failed**'} | ${r.name} | ${r.items} | ${r.candidates} | ${r.error || ''} |`)
      .join('\n');
    writeFileSync(
      process.env.GITHUB_STEP_SUMMARY,
      `## Scam radar — ${status}\n\n${summary}\n\n| state | source | items | candidates | error |\n| --- | --- | --- | --- | --- |\n${table}\n`,
      { flag: 'a' },
    );
  }

  if (status === 'failed') process.exit(1);
}

// Only run when this file is the program. The tests import insertCandidates and
// insertRun from here, and a module that starts a collection on import would
// demand the Supabase secrets from every test run.
const invokedDirectly = (() => {
  if (!process.argv[1]) return false;
  try {
    return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
})();

if (invokedDirectly) {
  run().catch((error) => {
    console.error(error instanceof Error ? error.stack || error.message : String(error));
    process.exit(1);
  });
}
