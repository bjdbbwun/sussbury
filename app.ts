import "dotenv/config";
import { createClient, SupabaseClient } from "@supabase/supabase-js";
import express from "express";
import { createHash, timingSafeEqual } from "node:crypto";

/**
 * Compares a presented secret with the configured one without leaking, through
 * how long the comparison took, how many leading characters were right.
 *
 * A plain `===` on a shared secret is a timing oracle: the difference is small
 * over a network, but the fix is three lines and the secret is the only thing
 * standing in front of the ingest and system-scan paths.
 */
function secretsMatch(presented: string, secret: string | null | undefined): boolean {
  const expected = String(secret ?? "");
  if (!expected) return false;
  const given = Buffer.from(presented, "utf8");
  const want = Buffer.from(expected, "utf8");
  if (given.length !== want.length) return false;
  return timingSafeEqual(given, want);
}

// ---------------------------------------------------------------------
// Secure Supabase Backend Client
// ---------------------------------------------------------------------

const supabaseUrl = process.env.SUPABASE_URL?.trim();
const supabaseServiceRoleKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

let supabaseAdminClient: SupabaseClient | null = null;

function getSupabaseAdmin(): SupabaseClient {
  if (!supabaseUrl || !supabaseServiceRoleKey) {
    throw new Error(
      "Supabase backend configuration is missing. Add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY to the server environment."
    );
  }

  if (!supabaseAdminClient) {
    supabaseAdminClient = createClient(
      supabaseUrl,
      supabaseServiceRoleKey,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false
        },
        global: {
          headers: {
            "X-Client-Info": "sussbury-backend"
          }
        }
      }
    );
  }

  return supabaseAdminClient;
}

/**
 * A client that acts as the signed-in person, not as the service role.
 *
 * The family functions in the database decide who may do what from auth.uid():
 * raise_sos reads the guardian off the caller's own profile, link_senior_to_me
 * refuses a self-link and refuses to take a senior from another guardian, and
 * accept_family_invite binds the code to the address on the invite. Called with
 * the service key, auth.uid() is null and every one of them refuses - which is
 * why the SOS button answered 503. The service key still never leaves the
 * server: the token is the one the caller already sent, and the browser is
 * never handed a key of its own.
 */
/**
 * A client that acts as the service role, for tables that hold no personal data.
 *
 * The template library is one of them: it stores shapes, not messages. A signed-in
 * person may read it, but the write is the server's, because the row has to be
 * built from the message on the server and the caller's own token must not be
 * able to write anything a person typed into it.
 */
function serviceClient(): SupabaseClient {
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!supabaseUrl || !serviceKey) {
    throw new Error("Supabase service configuration is missing. Add SUPABASE_SERVICE_ROLE_KEY to the server environment.");
  }
  return createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

/**
 * How many times a bucket has been hit in one window.
 *
 * rate_limit_hit adds one; reading has to be a plain select or every look at the
 * door would count as a knock.
 */
async function readRateWindow(supabase: SupabaseClient, bucket: string, windowStart: string): Promise<number> {
  try {
    const { data } = await supabase
      .from("rate_limit_windows")
      .select("hits")
      .eq("bucket", bucket)
      .eq("window_start", windowStart)
      .maybeSingle();
    return Number((data as { hits?: number } | null)?.hits ?? 0) || 0;
  } catch (error: any) {
    console.warn("[Tersok Rate Window]:", error?.message || error);
    return 0;
  }
}

/**
 * The client that speaks as nobody: the anon key, no session.
 *
 * Sign-in has to be attempted as the anonymous front door, because that is the
 * only identity that may ask for a password.
 */
function getSupabaseAnon(): SupabaseClient {
  const anonKey = (process.env.VITE_SUPABASE_ANON_KEY ?? process.env.SUPABASE_ANON_KEY ?? "").trim();
  if (!supabaseUrl || !anonKey) {
    throw new Error("Supabase anon configuration is missing. Add VITE_SUPABASE_ANON_KEY to the server environment.");
  }
  return createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

function userScopedClient(accessToken: string): SupabaseClient {
  const anonKey = (process.env.VITE_SUPABASE_ANON_KEY ?? process.env.SUPABASE_ANON_KEY ?? "").trim();
  if (!supabaseUrl || !anonKey) {
    throw new Error("Supabase anon configuration is missing. Add VITE_SUPABASE_ANON_KEY to the server environment.");
  }
  return createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
  });
}

/** The bearer the caller sent, already checked by authenticateUser. */
function bearerToken(req: any): string {
  const parts = String(req.headers.authorization ?? "").split(" ");
  return parts.length === 2 ? parts[1] : "";
}

/**
 * The database says what went wrong in English prose; the app needs a code.
 *
 * The two sides of a link fail in ways a person can act on - a code that is
 * used, an account that is already watched by someone else, a senior trying to
 * link themselves - and each one gets its own code so the screen can say the
 * true sentence instead of one sentence for everything.
 */
function familyErrorCode(message: string): { code: string; status: number } {
  const text = message.toLowerCase();
  if (text.includes("not authenticated") || text.includes("sign in first")) return { code: "not_authenticated", status: 401 };
  if (text.includes("cannot link yourself")) return { code: "self_link", status: 409 };
  if (text.includes("already linked to another guardian")) return { code: "already_linked", status: 409 };
  if (text.includes("only guardians")) return { code: "not_a_guardian", status: 403 };
  if (text.includes("not a senior")) return { code: "not_a_senior", status: 422 };
  if (text.includes("profile not found")) return { code: "not_found", status: 404 };
  if (text.includes("invite")) return { code: "invalid_invite", status: 422 };
  return { code: "family_failed", status: 503 };
}

/**
 * Why an invite was refused, for the sentence on the screen.
 *
 * accept_family_invite answers one sentence for every failure so a guessed code
 * cannot be told apart from a real one. That leaves the person who was actually
 * sent the code with nothing to act on, so this reads the invite row after the
 * refusal and names the reason - but only for the code that was just tried, and
 * only after the function has counted the attempt. Returns null when the row
 * says nothing useful, which keeps the old single sentence.
 */
async function inviteFailureReason(
  supabase: SupabaseClient,
  rawCode: string,
  callerEmail: string,
): Promise<string | null> {
  const code = rawCode.trim();
  // The column is text and the query is a filter, so anything that is not a code
  // character is not a code and never reaches the query.
  if (!/^[A-Za-z0-9-]{1,64}$/.test(code)) return "invite_not_found";
  try {
    const { data: byCode } = await supabase
      .from("family_invites")
      .select("guardian_id, invitee_email, expires_at, accepted_at")
      .eq("code", code.toUpperCase())
      .maybeSingle();
    let invite = byCode as { guardian_id?: string; invitee_email?: string; expires_at?: string; accepted_at?: string | null } | null;
    if (!invite) {
      const { data: byToken } = await supabase
        .from("family_invites")
        .select("guardian_id, invitee_email, expires_at, accepted_at")
        .eq("token", code.toLowerCase())
        .maybeSingle();
      invite = byToken as typeof invite;
    }
    if (!invite) return "invite_not_found";
    if (invite.accepted_at) return "invite_used";
    if (invite.expires_at && new Date(invite.expires_at).getTime() < Date.now()) return "invite_expired";
    if (callerEmail && String(invite.invitee_email ?? "").toLowerCase() !== callerEmail) return "invite_other_account";
    return null;
  } catch (err: any) {
    console.error("[Tersok Invite Reason]:", err?.message || err);
    return null;
  }
}

import { checkMessage } from "./src/lib/message-check.js";
import { judgeUndecidedMessage } from "./ai-judge-run.js";
import { buildMessageHistoryRow, recordedContentType, recordedRiskLevel } from "./scan-history.js";
import { notifyFamily } from "./family-alert.js";
import { deleteAccountData } from "./account-delete.js";
import { createRateLimiter as createSharedRateLimiter, clientIp } from "./rate-limit.js";
import { buildPushDeliverer, publicKey, pushPayloadFor } from "./push.js";
import { sendSms, smsConfigured, smsTextFor } from "./sms.js";
import { buildLearningRow, deleteLearningRows, toJsonLine } from "./src/lib/learning.js";
import { signalsForDecision } from "./ai-judge.js";
import { chainsMatching, walletAddressIn } from "./src/lib/wallet.js";
import { regressions, verifyBrandDomains } from "./src/lib/brand-verification.js";
import { nameOnlyImpersonation } from "./moroccan-brands.js";
import { analyzeUrlSignals, assertPublicHost, detectWalletDemand, firstWalletAddress, isAuthoritativeFeed, parentDomainKeys, registrableDomain, threatLookupKeys, type LeadEvidence, type Signal, type SignalReport } from "./signals.js";
import { buildBloom, serializeBloom } from "./src/lib/bloom.js";
import { loadBrandTemplates, type TemplateStore } from "./src/lib/brand-template-store.js";
import { canFileReport, formatMoneyTarget, isReportReason, readMoneyTarget } from "./src/lib/money-target.js";
import {
  isCurrentReportedNumber,
  summarizeReportedNumberEvents,
  type ReportedNumberEvent,
  type ReportedNumberSummary,
} from "./src/lib/number-registry.js";
import { normalizeReportedPhone } from "./src/lib/number-normalize.js";
import { hasReportedNumberSpoofRisk, spoofRiskSignal } from "./src/lib/number-spoof.js";
import { decideReportedNumber } from "./src/lib/number-decide.js";
import { renderReportPage } from "./src/lib/public-report-page.js";
import { whoisCreationDate } from "./domain-age.js";
import { fromLinkScan, toSignals, conclusiveEvidence } from "./src/lib/block/signal-inputs.js";
import { findHostFamily } from "./src/lib/family.js";
import { findOfficialSender } from "./src/lib/official-senders.js";
import { parseMoroccanNumbers } from "./src/lib/moroccan-numbers.js";
import { explain } from "./src/lib/explain/layers.js";
import { isPushEndpoint } from "./src/lib/push-endpoint.js";
import { LOGIN_RETRY_MINUTES, LOGIN_WINDOW_MINUTES, loginLocked } from "./src/lib/login-lock.js";
import { submissionRow } from "./src/lib/template/submission.js";
import { scoreRisk } from "./src/lib/block/risk-score.js";
import { decide, DEFAULT_BLOCKING_LEVEL } from "./src/lib/block/block-decision.js";
import { runRadar } from "./radar-run.js";
import { pullThreatSource } from "./threat-pull.js";
import { createDestroyLeadCheck, DESTROY_CHECK_SOURCE } from "./destroy-lead.js";
import { CONTACT_PER_HOUR, checkContactMessage } from "./src/lib/contact-message.js";
import {
  chooseThreatHit,
  isCommerciallyUsable,
  LICENSED_COMMERCIAL_USE,
  parseDohAnswer,
  sourcesWithFeeds,
  staleSources,
  type ThreatLookup,
} from "./ingest.js";


async function authenticateUser(req: any, res: any): Promise<any | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    res.status(401).json({ success: false, message: "Authorization header is missing." });
    return null;
  }

  const parts = authHeader.split(" ");
  if (parts.length !== 2 || parts[0].toLowerCase() !== "bearer") {
    res.status(401).json({ success: false, message: "Bearer token is malformed." });
    return null;
  }

  const accessToken = parts[1];
  try {
    const supabase = getSupabaseAdmin();
    const { data: { user }, error } = await supabase.auth.getUser(accessToken);

    if (error || !user) {
      res.status(401).json({ success: false, message: "Invalid or expired token." });
      return null;
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("id")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError || !profile) {
      res.status(403).json({ success: false, message: "User profile not found." });
      return null;
    }

    return user;
  } catch (err) {
    res.status(401).json({ success: false, message: "Authentication failed." });
    return null;
  }
}

async function markScanAsFailed(scanId: string, errorType: string) {
  try {
    const supabase = getSupabaseAdmin();
    await supabase
      .from("scan_history")
      .update({
        processing_status: "failed",
        processed_at: new Date().toISOString(),
        processing_error: errorType
      })
      .eq("id", scanId);
  } catch (err) {
    console.error("[Tersok Mark Failed Error]:", err);
  }
}

// ---------------------------------------------------------------------
// Request guards: signed-in user, per-IP rate limiting
// ---------------------------------------------------------------------

async function requireAuthenticatedUser(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  const user = await authenticateUser(req, res);
  if (!user) return; // authenticateUser already sent the error response
  (req as any).user = user;
  next();
}

const createRateLimiter = (options: { windowMs: number; max: number; keyPrefix: string }) =>
  createSharedRateLimiter({
    ...options,
    rpc: async (bucket, windowStart) => {
      try {
        const { data, error } = await getSupabaseAdmin().rpc("rate_limit_hit", {
          p_bucket: bucket,
          p_window_start: windowStart,
        });
        if (error || typeof data !== "number") return null;
        return data;
      } catch {
        return null;
      }
    },
  });

// ---------------------------------------------------------------------
// Domain registration age via RDAP (real data only)
// ---------------------------------------------------------------------

export type DomainAgeLookup = {
  status: "known" | "unknown";
  domain: string;
  ageDays?: number;
  registeredAt?: string;
  source: string;
  reason?: string;
};

const domainAgeCache = new Map<string, { value: DomainAgeLookup; expiresAt: number }>();

// Tersok's own threat table. One indexed lookup, no third party in the scan
// path, and a table that is too old is reported as stale rather than trusted.
// The feeds we currently run, cached briefly: a lookup must not consult a
// source that has been switched off, and a scan should not pay a query for it.
let enabledCache: {
  names: string[];
  fetchable: string[];
  firstSeen: Record<string, string | null>;
  expiresAt: number;
} | null = null;
const ENABLED_TTL_MS = 5 * 60 * 1000;

async function enabledSourceNames(): Promise<{
  names: string[];
  fetchable: string[];
  firstSeen: Record<string, string | null>;
}> {
  if (enabledCache && enabledCache.expiresAt > Date.now()) return enabledCache;
  try {
    const supabase = getSupabaseAdmin();
    // enabled is not the whole gate: a source whose terms do not permit
    // commercial use is never read, however its enabled flag is set. The query
    // and the filter below say the same thing on purpose, so a row with a null
    // commercial_use cannot slip through either one.
    const readSources = () =>
      supabase
        .from("threat_sources")
        .select("name, url, commercial_use, created_at")
        .eq("enabled", true)
        .in("commercial_use", [...LICENSED_COMMERCIAL_USE]);
    let { data, error }: { data: any[] | null; error: { message?: string } | null } = await readSources();
    if (error && /created_at/i.test(error.message)) {
      // A database that has not had the column yet is not a reason to answer
      // every scan "could not verify": the source list is the part that matters.
      ({ data, error } = await supabase
        .from("threat_sources")
        .select("name, url, commercial_use")
        .eq("enabled", true)
        .in("commercial_use", [...LICENSED_COMMERCIAL_USE]));
    }
    if (error) throw new Error(error.message);
    const rows = (data ?? []).filter((row: any) => isCommerciallyUsable(row.commercial_use));
    enabledCache = {
      names: rows.map((row: any) => String(row.name)),
      // Only a source with a feed can report, so only those are asked to.
      fetchable: sourcesWithFeeds(rows as any[]),
      // When each source was added, so a feed that has not had its first turn
      // yet is not mistaken for one that has stopped reporting.
      firstSeen: Object.fromEntries(rows.map((row: any) => [String(row.name), row.created_at ?? null])),
      expiresAt: Date.now() + ENABLED_TTL_MS,
    };
    return enabledCache;
  } catch (error: any) {
    console.error("[Tersok Enabled Sources Error]:", error?.message || error);
    return enabledCache ?? { names: [], fetchable: [], firstSeen: {} };
  }
}

async function lookupThreatTable(url: string, host: string): Promise<ThreatLookup> {
  try {
    const supabase = getSupabaseAdmin();
    // Only feeds we currently run may produce a verdict. Without this, a feed
    // switched off for its licence kept answering lookups from the rows it had
    // already written, which is exactly the thing switching it off is meant to
    // stop.
    const { names: enabled, fetchable, firstSeen } = await enabledSourceNames();
    if (enabled.length === 0) return { status: "unavailable" };

    // Every source we run has to have reported inside the window, not just the
    // newest one of them: a feed that fails every day must make the table stale
    // rather than let a smaller feed's success cover for it.
    const { data: runs, error: runError } = await supabase
      .from("threat_feed_runs")
      .select("source, finished_at")
      .eq("ok", true)
      .in("source", enabled)
      .order("finished_at", { ascending: false })
      .limit(200);
    if (runError) throw new Error(runError.message);
    const latest: Record<string, string | null> = {};
    for (const row of runs ?? []) {
      if (!(row.source in latest)) latest[row.source] = row.finished_at ?? null;
    }
    if (staleSources(fetchable, latest, Date.now(), firstSeen).length > 0) return { status: "stale" };

    const keys = threatLookupKeys(url, host);
    const parents = parentDomainKeys(host);
    const { data: rows, error: hitError } = await supabase
      .from("threat_entries")
      .select("source, kind, entry, evidence")
      .in("entry", [...keys, ...parents])
      .in("source", enabled)
      .limit(20);
    if (hitError) throw new Error(hitError.message);
    const hit = chooseThreatHit(rows ?? [], keys, parents);
    return hit ? { status: "hit", source: hit.source, matched: hit.entry, evidence: hit.evidence } : { status: "clean" };
  } catch (error: any) {
    console.error("[Tersok Threat Table Error]:", error?.message || error);
    return { status: "unavailable" };
  }
}

// The Destroy API asked during the scan: one more list that may have seen the
// name, consulted live so a domain listed this morning is not missed until the
// nightly pull lands.
//
// It sits behind the same gate as the table: the source row must be enabled and
// its terms must permit commercial use, so switching it off is a row, not a
// deploy. And it is only ever a lead: a hit raises the verdict to suspicious,
// a clean answer or an API that could not answer adds nothing.
const destroyLeadCheck = createDestroyLeadCheck();

async function lookupDestroyLead(host: string): Promise<LeadEvidence> {
  try {
    const { names } = await enabledSourceNames();
    if (!names.includes(DESTROY_CHECK_SOURCE)) return { source: DESTROY_CHECK_SOURCE, status: "unavailable" };
    const lead = await destroyLeadCheck.check(host);
    return { source: DESTROY_CHECK_SOURCE, status: lead.status };
  } catch (error: any) {
    // A check that could not be made is not a check that failed the link.
    console.warn("[Tersok Destroy Lead Error]:", error?.message || error);
    return { source: DESTROY_CHECK_SOURCE, status: "unavailable" };
  }
}

// Cloudflare DNS-over-HTTPS, cached per host: a name that does not resolve is
// worth saying out loud, and the answer does not change minute to minute.
const DNS_TIMEOUT_MS = 4000;
const DNS_TTL_MS = 6 * 60 * 60 * 1000;
const dnsCache = new Map<string, { value: "resolves" | "no-record" | "unknown"; expiresAt: number }>();

async function lookupDns(host: string): Promise<"resolves" | "no-record" | "unknown"> {
  const cached = dnsCache.get(host);
  if (cached && cached.expiresAt > Date.now()) return cached.value;

  let value: "resolves" | "no-record" | "unknown" = "unknown";
  try {
    const response = await fetch(
      `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(host)}&type=A`,
      { headers: { Accept: "application/dns-json" }, signal: AbortSignal.timeout(DNS_TIMEOUT_MS) },
    );
    if (response.ok) value = parseDohAnswer(await response.json());
  } catch (error: any) {
    console.warn("[Tersok DNS lookup failed]:", error?.message || error);
  }
  dnsCache.set(host, { value, expiresAt: Date.now() + DNS_TTL_MS });
  return value;
}
const DOMAIN_AGE_HIT_TTL_MS = 24 * 60 * 60 * 1000;
const DOMAIN_AGE_MISS_TTL_MS = 60 * 60 * 1000;
// The registration date is one input among several, and a slow registry is not
// a reason to keep someone waiting: past this, the age is simply unknown.
const DOMAIN_AGE_TIMEOUT_MS = 1200;

// IANA publishes the RDAP service for every TLD. Resolving the TLD here means
// we query the registry that owns the domain directly, instead of depending on
// a third-party redirector.
const RDAP_BOOTSTRAP_URL = "https://data.iana.org/rdap/dns.json";
const RDAP_BOOTSTRAP_TTL_MS = 24 * 60 * 60 * 1000;
let rdapBootstrapCache: { services: Map<string, string>; expiresAt: number } | null = null;

/**
 * What a scan is allowed to remember.
 *
 * The URL a person checks can be intimate: a clinic page, a dating profile, a
 * bank login. The host and the path are what makes a check recognisable later;
 * the query string is where the intimate part usually sits, so it is dropped
 * before the row is written rather than deleted ninety days later. A message is
 * capped, because it is the person's own words and we only need enough to
 * recognise the check.
 */
export function sanitizePreview(contentType: string, value: string): string {
  const trimmed = (value || "").trim();
  if (contentType === "url") {
    try {
      const parsed = new URL(trimmed);
      const hostAndPath = `${parsed.host}${parsed.pathname === "/" ? "" : parsed.pathname}`;
      return hostAndPath.slice(0, 200);
    } catch {
      return trimmed.split("?")[0].split("#")[0].slice(0, 200);
    }
  }
  return trimmed.slice(0, 200);
}

function normalizeDomain(input: string): string | null {
  const candidate = input.trim().toLowerCase().replace(/\.$/, "");
  if (!candidate || candidate.length > 253) return null;
  const valid = /^(?=.{4,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(candidate);
  return valid ? candidate : null;
}

async function getRdapServices(signal: AbortSignal): Promise<Map<string, string>> {
  if (rdapBootstrapCache && rdapBootstrapCache.expiresAt > Date.now()) {
    return rdapBootstrapCache.services;
  }

  const response = await fetch(RDAP_BOOTSTRAP_URL, {
    headers: { Accept: "application/json" },
    signal,
  });
  if (!response.ok) {
    throw new Error(`RDAP bootstrap responded with HTTP ${response.status}`);
  }

  const payload: any = await response.json();
  const services = new Map<string, string>();

  for (const service of payload?.services ?? []) {
    const tlds: string[] = Array.isArray(service?.[0]) ? service[0] : [];
    const urls: string[] = Array.isArray(service?.[1]) ? service[1] : [];
    const base = urls.find((url) => url.startsWith("https://")) ?? urls[0];
    if (!base) continue;
    const normalizedBase = base.endsWith("/") ? base : `${base}/`;
    for (const tld of tlds) {
      services.set(String(tld).toLowerCase(), normalizedBase);
    }
  }

  rdapBootstrapCache = { services, expiresAt: Date.now() + RDAP_BOOTSTRAP_TTL_MS };
  return services;
}

function parseRdapAge(domain: string, payload: any): DomainAgeLookup {
  const events: any[] = Array.isArray(payload?.events) ? payload.events : [];
  const registration = events.find((event) => event?.eventAction === "registration" && event?.eventDate);
  if (!registration) throw new Error("RDAP response has no registration event");
  const registeredAt = new Date(registration.eventDate);
  if (Number.isNaN(registeredAt.getTime())) throw new Error("RDAP registration date could not be parsed");
  const ageDays = Math.max(0, Math.floor((Date.now() - registeredAt.getTime()) / 86400000));
  const result: DomainAgeLookup = {
    status: "known",
    domain,
    ageDays,
    registeredAt: registeredAt.toISOString(),
    source: "RDAP",
  };
  domainAgeCache.set(domain, { value: result, expiresAt: Date.now() + DOMAIN_AGE_HIT_TTL_MS });
  return result;
}

/**
 * Whether the URL a response came from is a different origin from the one that
 * was checked before the request.
 *
 * A hop that stayed on the same origin was vetted by the caller; a hop that did
 * not has to be vetted again, and a URL that cannot be parsed is never trusted.
 */
export function rdapHopNeedsRecheck(requested: string, landed: string): boolean {
  try {
    return new URL(requested).origin !== new URL(landed).origin;
  } catch {
    return true;
  }
}

const RDAP_MAX_BYTES = 512 * 1024;
const RDAP_MAX_REDIRECTS = 3;

/**
 * One RDAP GET that cannot be walked onto an internal address.
 *
 * The registry's answer is data, but where it points is not: a 302 from a
 * registry (or from rdap.org) to http://169.254.169.254/ was followed by fetch
 * with redirect:"follow", past the guard the page scanner applies on every hop.
 * Redirects are followed by hand here, each hop is checked against the address
 * it resolves to, and the body is capped before it is parsed.
 */
async function fetchRdap(url: string, signal: AbortSignal): Promise<Response> {
  let current = url;
  for (let hop = 0; hop <= RDAP_MAX_REDIRECTS; hop++) {
    const parsed = new URL(current);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      throw new Error("RDAP hop is not an http(s) address");
    }
    // Resolves the name and refuses anything that is not a public address,
    // including a registry that answers with 127.0.0.1 or 169.254.169.254.
    await assertPublicHost(parsed.hostname);
    const response = await fetch(current, {
      headers: { Accept: "application/rdap+json, application/json" },
      signal,
      redirect: "manual",
    });
    // Where the answer really came from. redirect:"manual" should keep the
    // response on the hop we checked, but the runtime is the one that decides,
    // and a hop that landed somewhere else is a hop nobody vetted: the final URL
    // is checked again before its body is read.
    if (response.url && rdapHopNeedsRecheck(current, response.url)) {
      const landed = new URL(response.url);
      if (landed.protocol !== "https:" && landed.protocol !== "http:") {
        throw new Error("RDAP answer came from a non-http(s) address");
      }
      await assertPublicHost(landed.hostname);
    }
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) throw new Error(`RDAP redirected without a location (HTTP ${response.status})`);
      current = new URL(location, current).toString();
      continue;
    }
    return response;
  }
  throw new Error("RDAP redirected too many times");
}

/** The RDAP body, read once and refused if it is not a size a record can be. */
async function readRdapJson(response: Response): Promise<any> {
  const body = await response.text();
  if (body.length > RDAP_MAX_BYTES) throw new Error("RDAP answer is larger than expected");
  return JSON.parse(body);
}

async function lookupDomainAge(host: string): Promise<DomainAgeLookup> {
  // RDAP answers about a registrable domain, not about a host. Asking a registry
  // about paypal-secure-login.verify-account.info is a 400 by design; the
  // question is about verify-account.info.
  const domain = registrableDomain(host);
  const cached = domainAgeCache.get(domain);
  if (cached && cached.expiresAt > Date.now()) return cached.value;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), DOMAIN_AGE_TIMEOUT_MS);

  try {
    const services = await getRdapServices(controller.signal);
    const tld = domain.split(".").pop() ?? "";
    const baseUrl = services.get(tld);
    if (!baseUrl) {
      throw new Error(`No RDAP service is registered for .${tld}`);
    }

    const response = await fetchRdap(`${baseUrl}domain/${encodeURIComponent(domain)}`, controller.signal);

    if (!response.ok) {
      // A registry that does not answer, or answers 400 for a shape it does not
      // accept, is not the end: rdap.org is a public front door that resolves the
      // registry itself. One retry, then the answer is honestly unknown.
      const fallback = await fetchRdap(`https://rdap.org/domain/${encodeURIComponent(domain)}`, controller.signal);
      if (!fallback.ok) throw new Error(`RDAP responded with HTTP ${response.status}`);
      return parseRdapAge(domain, await readRdapJson(fallback));
    }

    return parseRdapAge(domain, await readRdapJson(response));
  } catch (error: any) {
    // RDAP has nothing for this TLD (no service is registered for .ma, for
    // one), so ask the registry's WHOIS before giving up. It returns the real
    // registration date, which is the same fact RDAP would have given.
    const whoisRegisteredAt = await whoisCreationDate(domain);
    if (whoisRegisteredAt) {
      const registeredAt = new Date(whoisRegisteredAt);
      const result: DomainAgeLookup = {
        status: "known",
        domain,
        ageDays: Math.max(0, Math.floor((Date.now() - registeredAt.getTime()) / 86400000)),
        registeredAt: registeredAt.toISOString(),
        source: "WHOIS",
      };
      domainAgeCache.set(domain, { value: result, expiresAt: Date.now() + DOMAIN_AGE_HIT_TTL_MS });
      return result;
    }

    // Never invent an age: report the signal as unknown.
    const result: DomainAgeLookup = {
      status: "unknown",
      domain,
      source: "RDAP",
      reason: error?.name === "AbortError" ? "RDAP lookup timed out" : (error?.message || "RDAP lookup failed"),
    };
    domainAgeCache.set(domain, { value: result, expiresAt: Date.now() + DOMAIN_AGE_MISS_TTL_MS });
    return result;
  } finally {
    clearTimeout(timer);
  }
}

// ---------------------------------------------------------------------
// Server Setup
// ---------------------------------------------------------------------

// The API as an Express app, so the same routes run in two places: the local
// dev server below, and the Vercel function in api/index.ts, which calls this
// and hands it the request. Nothing here listens on a port or serves files.
export function createApiApp(options: { parseJson?: boolean } = {}): express.Express {
  const app = express();

  // JSON parsing and CORS headers.
  // Only origins listed in CORS_ALLOWED_ORIGINS get CORS headers. With the
  // variable unset, browsers on other origins are refused: the app itself is
  // served from this same origin, so it needs nothing.
  if (options.parseJson !== false) {
    app.use(express.json({ limit: "512kb" }));
  }
  const allowedOrigins = (process.env.CORS_ALLOWED_ORIGINS || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  if (allowedOrigins.length === 0) {
    console.warn("[CORS] CORS_ALLOWED_ORIGINS is not set. Cross-origin browser calls will be refused.");
  }

  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin && allowedOrigins.includes(origin)) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Vary", "Origin");
      res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type, X-API-Key, Authorization");
    }
    if (req.method === "OPTIONS") {
      return res.sendStatus(204);
    }
    next();
  });

  // Coarse per-IP ceiling for every API route; individual routes add stricter
  // limits below.
  const publicLimiter = createRateLimiter({ windowMs: 60 * 1000, max: 120, keyPrefix: "api" });
  app.use("/api", publicLimiter);

  app.get("/api/v1/system/supabase-health", async (_req, res) => {
    try {
      const supabase = getSupabaseAdmin();

      const { error } = await supabase
        .from("scan_history")
        .select("id")
        .limit(1);

      if (error) {
        console.error("[Supabase Health Error]:", error.message);

        return res.status(500).json({
          success: false,
          service: "supabase",
          status: "unavailable",
          message: "Supabase connection failed."
        });
      }

      return res.json({
        success: true,
        service: "supabase",
        status: "connected"
      });
    } catch (error: any) {
      console.error(
        "[Supabase Configuration Error]:",
        error?.message || error
      );

      return res.status(500).json({
        success: false,
        service: "supabase",
        status: "not_configured",
        message:
          "Supabase backend environment variables are missing."
      });
    }
  });

  // The owner dashboard. Owner-only is decided here, on the server, from the
  // profile row and an optional allowlist of emails; the client cannot ask for
  // it any other way, and the service key never leaves this process.
  app.get("/api/v1/owner/dashboard", async (req, res) => {
    const user = await authenticateUser(req, res);
    if (!user) return;

    try {
      const supabase = getSupabaseAdmin();
      const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .maybeSingle();

      const allowlist = (process.env.OWNER_EMAILS ?? "")
        .split(",")
        .map((value) => value.trim().toLowerCase())
        .filter(Boolean);
      // From the verified token. The profile row carries an email column too,
      // and the account it belongs to can write it, so an allowlist read from
      // there is an allowlist the account can join.
      const email = String(user.email ?? "").toLowerCase();
      // Fail closed: an empty allowlist used to mean "any admin is an owner",
      // which is the whole of the check when nobody sets the variable.
      const isOwner = profile?.role === "admin" && allowlist.length > 0 && allowlist.includes(email);
      if (!isOwner) {
        return res.status(403).json({ success: false, message: "Not available for this account." });
      }

      const requested = Number(req.query.days ?? 14);
      const days = Math.min(90, Math.max(7, Number.isFinite(requested) ? requested : 14));
      const brand = String(req.query.brand ?? "").trim().slice(0, 80) || null;
      const { data, error } = await supabase.rpc("dashboard_owner", { p_days: days, p_brand: brand });
      if (error) throw new Error(error.message);
      return res.json({ success: true, ...(data as object) });
    } catch (error: any) {
      console.error("[Tersok Dashboard]:", error?.message || error);
      return res.status(503).json({ success: false, message: "The figures could not be read right now." });
    }
  });

  // -------------------------------------------------------------------------
  // Push subscriptions. The guardian's own device is what the family alert
  // reaches when it is not the app being opened.
  // -------------------------------------------------------------------------
  app.get("/api/v1/push/key", async (_req, res) => {
    const key = publicKey();
    if (!key) {
      // Not configured is a deployment state, not an error the person caused.
      return res.status(503).json({ success: false, message: "Notifications are not set up yet." });
    }
    return res.json({ success: true, key });
  });

  // Signing in, through the server.
  //
  // The browser used to call the auth provider directly, so a wrong password was
  // invisible to this app and nothing could count it: a password could be tried
  // at whatever rate the network allowed. The attempt now goes through here, it
  // is counted in the same rate limiter the rest of the API uses, and an address
  // that has failed too often is held for the length of the window.
  app.post("/api/v1/auth/sign-in", async (req, res) => {
    const email = String(req.body?.email ?? "").trim().toLowerCase().slice(0, 200);
    const password = String(req.body?.password ?? "");
    if (!email || !password) {
      return res.status(400).json({ success: false, code: "missing_credentials", message: "An email and a password are needed." });
    }
    const ip = clientIp(req);
    const windowStart = new Date(Math.floor(Date.now() / (LOGIN_WINDOW_MINUTES * 60000)) * LOGIN_WINDOW_MINUTES * 60000).toISOString();

    // A read and a bump are different acts: rate_limit_hit adds one, so reading
    // the count with it would make every look at the door count as a knock and
    // lock a person out in two attempts instead of five.
    const countOf = async (bucket: string) => {
      try {
        const { data } = await getSupabaseAdmin()
          .from("rate_limit_windows")
          .select("hits")
          .eq("bucket", bucket)
          .eq("window_start", windowStart)
          .maybeSingle();
        return Number((data as { hits?: number } | null)?.hits ?? 0) || 0;
      } catch (error: any) {
        // A counter that cannot be read must not lock everyone out: the attempt
        // is allowed and the failure is logged.
        console.warn("[Tersok Login Counter]:", error?.message || error);
        return 0;
      }
    };
    const bump = async (bucket: string) => {
      try {
        await getSupabaseAdmin().rpc("rate_limit_hit", { p_bucket: bucket, p_window_start: windowStart });
      } catch (error: any) {
        console.warn("[Tersok Login Bump]:", error?.message || error);
      }
    };

    // Reading the count first and only then bumping it keeps a refused attempt
    // from extending its own lock, which would make the wait unbounded.
    const before = { email: await countOf(`login:${email}`), ip: await countOf(`login-ip:${ip}`) };
    if (loginLocked(before)) {
      return res.status(429).json({
        success: false,
        code: "locked",
        retryAfterMinutes: LOGIN_RETRY_MINUTES,
        message: "Too many attempts. Wait a few minutes and try again.",
      });
    }

    try {
      const { data, error } = await getSupabaseAnon().auth.signInWithPassword({ email, password });
      if (error || !data?.session) {
        // The failure is counted, never described: which half was wrong is not
        // something the front door tells anyone.
        await bump(`login:${email}`);
        await bump(`login-ip:${ip}`);
        return res.status(401).json({ success: false, code: "bad_credentials", message: "The email or the password is wrong." });
      }
      return res.json({
        success: true,
        session: { access_token: data.session.access_token, refresh_token: data.session.refresh_token },
      });
    } catch (error: any) {
      console.error("[Tersok Login]:", error?.message || error);
      return res.status(503).json({ success: false, code: "login_failed", message: "The sign-in did not go through. Try again." });
    }
  });

  // A test notification, to the account that asks for it.
  //
  // "Did the alert arrive?" was a question nobody could answer without reading
  // the server's logs: the send happens inside a scan, its result was thrown
  // away, and a guardian whose phone refused the push had no way to find out.
  // This sends the same payload a dangerous check sends, to the caller's own
  // devices, and answers with what the push service said.
  app.post("/api/v1/push/test", async (req, res) => {
    const user = await authenticateUser(req, res);
    if (!user) return;

    const deliver = buildPushDeliverer(getSupabaseAdmin());
    if (!deliver) {
      return res.status(503).json({ success: false, code: "push_off", message: "Push is not configured on this server." });
    }
    try {
      const { data: profile } = await getSupabaseAdmin()
        .from("profiles")
        .select("language, full_name")
        .eq("id", user.id)
        .maybeSingle();
      const language = String((profile as { language?: string | null } | null)?.language ?? "ar");
      const name = String((profile as { full_name?: string | null } | null)?.full_name ?? "").trim();
      const payload = pushPayloadFor(language, { name, kind: "threat" });
      const result = await deliver(user.id, payload);
      const { count } = await getSupabaseAdmin()
        .from("push_subscriptions")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id);
      return res.json({ success: true, result, devices: count ?? 0, payload });
    } catch (error: any) {
      console.error("[Tersok Push Test]:", error?.message || error);
      return res.status(502).json({ success: false, code: "push_failed", message: "The test notification did not go out." });
    }
  });

  app.post("/api/v1/push/subscribe", async (req, res) => {
    const user = await authenticateUser(req, res);
    if (!user) return;

    const subscription = req.body?.subscription ?? {};
    const endpoint = String(subscription?.endpoint ?? "").trim();
    const p256dh = String(subscription?.keys?.p256dh ?? "").trim();
    const auth = String(subscription?.keys?.auth ?? "").trim();
    if (!endpoint || !p256dh || !auth) {
      return res.status(400).json({ success: false, message: "That subscription is incomplete." });
    }
    // A push endpoint is a URL the browser's push service gave this device, and
    // only one of those: an endpoint on a server the caller runs would send a
    // family alert - a name, a verdict - to that server. The same rule is a
    // trigger on the table, because the client can write its own row directly.
    if (!isPushEndpoint(endpoint)) {
      return res.status(400).json({ success: false, message: "That subscription is not a push endpoint." });
    }

    try {
      const supabase = getSupabaseAdmin();
      // The endpoint identifies the device, and the row it lives in belongs to
      // the account that registered it. Without this check, an account that
      // learned another device's endpoint could move that row onto itself with
      // one upsert, and the family alerts for the other person's circle would
      // stop arriving on that phone.
      const { data: holder } = await supabase
        .from("push_subscriptions")
        .select("user_id")
        .eq("endpoint", endpoint)
        .maybeSingle();
      const holderId = (holder as { user_id?: string } | null)?.user_id ?? null;
      if (holderId && holderId !== user.id) {
        return res.status(409).json({ success: false, message: "That device is registered to another account." });
      }
      const { error } = await supabase.from("push_subscriptions").upsert(
        {
          user_id: user.id,
          endpoint,
          p256dh,
          auth,
          user_agent: String(req.headers["user-agent"] ?? "").slice(0, 300),
          last_seen_at: new Date().toISOString(),
        },
        { onConflict: "endpoint" },
      );
      if (error) throw new Error(error.message);
      return res.json({ success: true });
    } catch (error: any) {
      console.error("[Tersok Push] subscribe failed:", error?.message || error);
      return res.status(503).json({ success: false, message: "The device could not be registered right now." });
    }
  });

  app.post("/api/v1/push/unsubscribe", async (req, res) => {
    const user = await authenticateUser(req, res);
    if (!user) return;
    const endpoint = String(req.body?.endpoint ?? "").trim();
    if (!endpoint) return res.status(400).json({ success: false, message: "Which device?" });
    try {
      await getSupabaseAdmin().from("push_subscriptions").delete().eq("endpoint", endpoint).eq("user_id", user.id);
      return res.json({ success: true });
    } catch (error: any) {
      console.error("[Tersok Push] unsubscribe failed:", error?.message || error);
      return res.status(503).json({ success: false, message: "The device could not be removed right now." });
    }
  });

  // The offline copy: every known-bad host, packed into a Bloom filter so a
  // phone can keep it. Built once per snapshot per running instance.
  let offlineFilter: { snapshot: string; count: number; bytes: Uint8Array } | null = null;

  // How old the snapshot may be before this answer says so out loud. The feeds
  // run daily and the snapshot is rebuilt after the last pull, so a snapshot
  // older than a day and a half means a rebuild was missed. A stale list that
  // presents itself as current is worse than one that admits it: the phone
  // keeps a filter it believes is today's and quietly stops catching anything
  // new, which is the one failure this feature exists to prevent.
  const FILTER_STALE_AFTER_HOURS = 36;

  app.get("/api/v1/threat-filter", async (_req, res) => {
    try {
      const supabase = getSupabaseAdmin();

      // The snapshot's own build time is the only honest label. This used to be
      // the newest feed run's date, which said "yesterday" about a list that
      // could be days old: the feeds ran, the rebuild died, and the file looked
      // fresh because a feed had finished.
      const { data: head, error: headError } = await supabase
        .from("threat_hosts_cache")
        .select("version,built_at,host_count")
        .order("built_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (headError) throw new Error(headError.message);

      const rawBuiltAt = head?.built_at ? new Date(String(head.built_at)) : null;
      const builtAt = rawBuiltAt && Number.isFinite(rawBuiltAt.getTime()) ? rawBuiltAt : null;
      const ageHours = builtAt ? (Date.now() - builtAt.getTime()) / 3_600_000 : null;
      const stale = ageHours === null || ageHours > FILTER_STALE_AFTER_HOURS;
      const version = (builtAt ?? new Date()).toISOString().slice(0, 10);
      const snapshot = builtAt ? builtAt.toISOString() : "never-built";

      if (!offlineFilter || offlineFilter.snapshot !== snapshot) {
        // A database that has never built the snapshot still answers, from the
        // entries themselves. It is the slow path, and it says so in the
        // headers rather than pretending it has a build time.
        const { data: hosts, error } = await supabase.rpc("threat_hosts");
        if (error) throw new Error(error.message);
        const list = String(hosts ?? "").split("\n").filter(Boolean);
        if (list.length === 0) throw new Error("empty threat table");
        const filter = buildBloom(list, 0.01);
        offlineFilter = { snapshot, count: filter.count, bytes: serializeBloom(filter) };
      }

      res.setHeader("Content-Type", "application/octet-stream");
      // A stale list should not sit in a cache for an hour after it is fixed.
      res.setHeader("Cache-Control", stale ? "public, max-age=300" : "public, max-age=3600");
      res.setHeader("X-Filter-Version", version);
      res.setHeader("X-Filter-Count", String(offlineFilter.count));
      res.setHeader("X-Filter-Built-At", builtAt ? builtAt.toISOString() : "");
      res.setHeader("X-Filter-Age-Hours", ageHours === null ? "" : String(Math.floor(ageHours)));
      res.setHeader("X-Filter-Stale", stale ? "true" : "false");
      if (stale) {
        console.warn(
          "[Tersok Offline Filter] serving a stale snapshot:",
          builtAt ? builtAt.toISOString() : "never built",
          "age hours:",
          ageHours === null ? "unknown" : Math.floor(ageHours),
        );
      }
      return res.send(Buffer.from(offlineFilter.bytes));
    } catch (error: any) {
      console.error("[Tersok Offline Filter]:", error?.message || error);
      return res.status(503).json({ success: false, message: "The offline copy is not available right now." });
    }
  });

  // Reports against a phone number or a bank account, before someone sends
  // money. The wording is the feature: a count and dates, never a verdict on a
  // person. The reporter's identity is hashed for the rate limit and never
  // stored or shown.
  const moneyLimiter = createRateLimiter({ windowMs: 60 * 60 * 1000, max: 60, keyPrefix: "money" });

  const reporterKeyFor = (userId: string): string =>
    createHash("sha256")
      .update(`${userId}:${process.env.MONEY_REPORT_PEPPER ?? ""}`)
      .digest("hex")
      .slice(0, 32);

  type ReportedNumberLookup =
    | { status: "found"; summary: ReportedNumberSummary }
    | { status: "not_found" }
    | { status: "not_phone" }
    | { status: "unavailable" };

  async function lookupReportedNumber(supabase: SupabaseClient, raw: string): Promise<ReportedNumberLookup> {
    const number = normalizeReportedPhone(raw);
    if (!number) return { status: "not_phone" };

    try {
      const { data, error } = await supabase.rpc("number_report_events", {
        p_number: number,
      });
      if (error) throw new Error(error.message);
      const events = Array.isArray(data) ? data as ReportedNumberEvent[] : [];
      if (events.length === 0) return { status: "not_found" };
      const aggregate = summarizeReportedNumberEvents(events);
      const row: ReportedNumberSummary = {
        number_e164: number,
        ...aggregate,
        spoof_risk: hasReportedNumberSpoofRisk(events),
      };
      if (!isCurrentReportedNumber(row)) {
        console.error("[Tersok Number Registry]: lookup returned an invalid row.");
        return { status: "unavailable" };
      }
      return { status: "found", summary: row };
    } catch (error: any) {
      console.error("[Tersok Number Registry]:", error?.message || error);
      return { status: "unavailable" };
    }
  }

  app.post("/api/v1/money/check", moneyLimiter, async (req, res) => {
    if (!(process.env.MONEY_REPORT_PEPPER ?? "").trim()) {
      console.error("[Tersok Money] MONEY_REPORT_PEPPER is not set; reports are refused rather than hashed with a guessable salt.");
      return res.status(503).json({ success: false, message: "Reports are not available right now." });
    }
    const user = await authenticateUser(req, res);
    if (!user) return;

    const target = readMoneyTarget(String(req.body?.value ?? ""));
    if (!target) {
      return res.status(400).json({
        success: false,
        message: "Enter a Moroccan phone number or a 24-digit account number.",
      });
    }

    try {
      const supabase = getSupabaseAdmin();
      const sharedLookup = target.kind === "phone"
        ? await lookupReportedNumber(supabase, target.value)
        : null;
      if (sharedLookup?.status === "unavailable") {
        throw new Error("The shared number registry could not be checked.");
      }
      // A burst of reports followed by a month of silence is context, not proof.
      // It is named on its own so the card can show it even when nothing else
      // was found, and so a client can log the code it acted on.
      const spoof = spoofRiskSignal(
        sharedLookup?.status === "found" ? sharedLookup.summary : null,
      );
      // The registry the message path already reads: a number an institution
      // publishes for its customers. Without this, a bank's own published line
      // came back as "0 reports, nothing known" - the weaker answer, and the one
      // that makes a person doubt the real number instead of the fake one.
      const officialNumber = target.kind === "phone"
        ? findOfficialSender(parseMoroccanNumbers(target.value)[0] as never)
        : null;
      // This person's report only. The shared spam count is a separate result,
      // sourced from existing report references and their time-decayed weights.
      const { data, error } = await supabase
        .from("money_reports")
        .select("created_at, reason")
        .eq("target_value", target.value)
        .eq("reporter_key", reporterKeyFor(user.id))
        .order("created_at", { ascending: false });
      if (error) throw new Error(error.message);
      const mine = (data ?? []) as Array<{ created_at?: string; reason?: string }>;
      const reasons: Record<string, number> = {};
      for (const row of mine) {
        const reason = String(row.reason ?? "");
        if (reason) reasons[reason] = (reasons[reason] ?? 0) + 1;
      }
      return res.json({
        success: true,
        kind: target.kind,
        value: target.value,
        display: formatMoneyTarget(target),
        reports: {
          count: mine.length,
          firstAt: mine.length ? mine[mine.length - 1].created_at ?? null : null,
          lastAt: mine.length ? mine[0].created_at ?? null : null,
          reasons,
        },
        spoofRisk: Boolean(spoof),
        spoofNote: spoof ? spoof.code : null,
        // A published line is a fact about the number, not a clean bill of
        // health: it says whose number it is, and it is the answer to "is this
        // really my bank's number?".
        official: officialNumber
          ? {
              institution: officialNumber.institution,
              institutionAr: officialNumber.institutionAr,
              purpose: officialNumber.purpose,
              purposeAr: officialNumber.purposeAr,
              category: officialNumber.category,
              source: officialNumber.source ?? null,
            }
          : null,
        reportedNumber: sharedLookup?.status === "found"
          ? {
              report_count: sharedLookup.summary.report_count,
              category: sharedLookup.summary.category,
              score: sharedLookup.summary.score,
              active: sharedLookup.summary.active,
              multiple_reports: sharedLookup.summary.multiple_reports,
              spoof_risk: sharedLookup.summary.spoof_risk,
            }
          : null,
      });
    } catch (error: any) {
      console.error("[Tersok Money Check]:", error?.message || error);
      return res.status(503).json({ success: false, message: "The check could not run. Try again in a moment." });
    }
  });

  app.post("/api/v1/money/report", moneyLimiter, async (req, res) => {
    if (!(process.env.MONEY_REPORT_PEPPER ?? "").trim()) {
      console.error("[Tersok Money] MONEY_REPORT_PEPPER is not set; the report was refused.");
      return res.status(503).json({ success: false, message: "Reports are not available right now." });
    }
    const user = await authenticateUser(req, res);
    if (!user) return;

    const target = readMoneyTarget(String(req.body?.value ?? ""));
    const reason = String(req.body?.reason ?? "");
    if (!target) {
      return res.status(400).json({ success: false, message: "Enter a Moroccan phone number, a 24-digit account number or a link." });
    }
    if (!isReportReason(reason)) {
      return res.status(400).json({ success: false, message: "Choose one of the listed reasons." });
    }

    try {
      const supabase = getSupabaseAdmin();
      const reporter = reporterKeyFor(user.id);
      const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const { data: recent, error: recentError } = await supabase.rpc("money_reports_recent", {
        p_reporter: reporter,
        p_since: since,
      });
      if (recentError) throw new Error(recentError.message);
      if (!canFileReport(Number(recent ?? 0))) {
        return res.status(429).json({
          success: false,
          message: "You have filed several reports today. Try again tomorrow.",
        });
      }

      const { error: insertError } = await supabase.from("money_reports").insert({
        target_kind: target.kind,
        target_value: target.value,
        reason,
        reporter_key: reporter,
      });
      // One account, one report per value. The unique index is the rule; a
      // second attempt is not an error the person needs to see.
      if (insertError && (insertError as any).code === "23505") {
        const existing = target.kind === "phone"
          ? await lookupReportedNumber(supabase, target.value)
          : null;
        return res.status(200).json({
          success: true,
          already: true,
          kind: target.kind,
          value: target.value,
          display: formatMoneyTarget(target),
          reportedNumber: existing?.status === "found"
            ? {
                report_count: existing.summary.report_count,
                category: existing.summary.category,
                score: existing.summary.score,
                active: existing.summary.active,
                multiple_reports: existing.summary.multiple_reports,
                spoof_risk: existing.summary.spoof_risk,
              }
            : null,
        });
      }
      if (insertError) throw new Error(insertError.message);

      const updated = target.kind === "phone"
        ? await lookupReportedNumber(supabase, target.value)
        : null;
      return res.status(201).json({
        success: true,
        kind: target.kind,
        value: target.value,
        display: formatMoneyTarget(target),
        reportedNumber: updated?.status === "found"
          ? {
              report_count: updated.summary.report_count,
              category: updated.summary.category,
              score: updated.summary.score,
              active: updated.summary.active,
              multiple_reports: updated.summary.multiple_reports,
              spoof_risk: updated.summary.spoof_risk,
            }
          : null,
      });
    } catch (error: any) {
      console.error("[Tersok Money Report]:", error?.message || error);
      return res.status(503).json({ success: false, message: "The report could not be saved. Try again in a moment." });
    }
  });

  // Off unless someone turns it on, on purpose. A public page that attaches a
  // report count to a phone number or an account is a claim about an
  // identifiable person, and until the legal question is settled it does not
  // reach the open web.
  // The public report pages are gone, not switched off: no value of a variable
  // brings back a page that publishes one person's accusation about another.
  const publicReportsEnabled = (): boolean => false;
  // A second switch, because existing and being indexable are two decisions.
  // The pages stay out of search engines until someone says the legal question
  // is settled.
  const publicReportsIndexable = (): boolean => false;

  const originOf = (req: any): string => {
    // The canonical address is configured, not read from the request: a host
    // header anyone can send must not decide what a search engine indexes.
    return (process.env.PUBLIC_ORIGIN ?? "").trim() || "https://sussbury.vercel.app";
  };

  // Every page that has something on it, one entry each. This is how the pages
  // get found at all, so it is built from the reports themselves and never from
  // a list someone has to remember to update.
  const renderSitemap = async (req: any, res: any) => {
    if (!publicReportsIndexable()) {
      return res
        .status(200)
        .type("application/xml")
        .send('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>');
    }
    // Nothing to list: the reported values are not public pages any more, so the
    // sitemap carries no address for them.
    return res
      .status(200)
      .type("application/xml")
      .send('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>');
    try {
      const supabase = getSupabaseAdmin();
      const { data, error } = await supabase
        .from("money_reports")
        .select("target_value, created_at")
        .order("created_at", { ascending: false })
        .limit(5000);
      if (error) throw new Error(error.message);
      const latest = new Map<string, string>();
      for (const row of data ?? []) {
        const value = String((row as any).target_value ?? "");
        if (!value || latest.has(value)) continue;
        latest.set(value, String((row as any).created_at ?? ""));
      }
      const origin = originOf(req);
      const xmlEscape = (input: string) =>
        input.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
      const urls = [...latest.entries()]
        .map(([value, at]) => {
          const lastmod = at ? new Date(at).toISOString().slice(0, 10) : "";
          return `<url><loc>${xmlEscape(`${origin}/r/${encodeURIComponent(value)}`)}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ""}</url>`;
        })
        .join("");
      res
        .status(200)
        .type("application/xml")
        .setHeader("Cache-Control", "public, max-age=300, s-maxage=900")
        .send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`);
    } catch (error: any) {
      console.error("[Tersok Sitemap]:", error?.message || error);
      res.status(503).type("text/plain").send("sitemap unavailable");
    }
  };

  app.get("/sitemap.xml", (req, res) => renderSitemap(req, res));

  // The public page for one value: real HTML, rendered here, with a title and a
  // description, because this page exists to be found.
  const renderPublicReport = async (rawValue: string, req: any, res: any) => {
    if (!publicReportsEnabled()) {
      return res
        .status(404)
        .type("html")
        .setHeader("X-Robots-Tag", "noindex, nofollow")
        .send(
          `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>غير متاح | ترسوك</title>` +
            `<meta name="robots" content="noindex,nofollow"></head><body style="font-family:system-ui;padding:40px;max-width:640px;margin:0 auto">` +
            `<h1 style="font-size:20px">هذه الصفحة غير متاحة</h1><p>صفحات البلاغات العامة غير مفعّلة.</p><p><a href="/">ترسوك</a></p></body></html>`,
        );
    }
    const target = readMoneyTarget(String(rawValue ?? ""));
    const notFound = (message: string) =>
      res.status(404).type("html").send(
        `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>${message} | ترسوك</title>` +
          `<meta name="robots" content="noindex"></head><body style="font-family:system-ui;padding:40px;max-width:640px;margin:0 auto">` +
          `<h1 style="font-size:20px">${message}</h1><p><a href="/">ترسوك</a></p></body></html>`,
      );
    if (!target) return notFound("هذه القيمة ليست رقماً ولا حساباً ولا رابطاً");

    try {
      const supabase = getSupabaseAdmin();
      const { data, error } = await supabase.rpc("money_report_summary", { p_value: target.value });
      if (error) throw new Error(error.message);
      const summary = (data ?? {}) as { count?: number; first?: string; last?: string; reasons?: Record<string, number> };
      const origin = originOf(req);
      return res
        .status(200)
        .type("html")
        .setHeader("Cache-Control", "public, max-age=60, s-maxage=300")
        .send(
          renderReportPage({
            value: target.value,
            display: formatMoneyTarget(target),
            kind: target.kind,
            summary: {
              count: Number(summary.count ?? 0),
              firstAt: summary.first ?? null,
              lastAt: summary.last ?? null,
              reasons: summary.reasons ?? {},
            },
            origin,
            indexable: publicReportsIndexable(),
          }),
        );
    } catch (error: any) {
      console.error("[Tersok Public Report]:", error?.message || error);
      return notFound("تعذر عرض هذه الصفحة الآن");
    }
  };

  // The public page for a reported value is removed: a report is a suspicion,
  // and publishing it about a number is an accusation the operator cannot stand
  // behind without a CNDP authorisation. The address answers 404, not a page.
  app.get("/r/*", (_req, res) => res.status(404).type("text/plain").send("not found"));
  // Vercel sends the clean address here through a rewrite; the value travels in
  // the query so the page keeps its path on the way in.
  app.get("/", (req, res, next) => {
    if (req.query?.page === "report") return res.status(404).type("text/plain").send("not found");
    if (req.query?.page === "sitemap") return renderSitemap(req, res);
    return next();
  });

  // Real Tersok scan pipeline: URL scan endpoint
  // URL scan. Deterministic: blocklists, domain age, redirects, TLS and page
  // content. No model is involved, and the verdict is the merge of the signals
  // that actually ran.

  /**
   * The push half of a family alert, or undefined when the keys are not set.
   *
   * The guardian's own profile language decides the words, so the notification
   * arrives in the language they read the app in rather than in the language of
   * the person who was checked.
   */
  const pushDeliverer = (supabase: any) => {
    const push = buildPushDeliverer(supabase);
    // SMS costs money per message and is off unless SMS_PROVIDER is set. When
    // it is on, switching providers is a variable, not a code change.
    const smsOn = smsConfigured();
    if (!push && !smsOn) return undefined;

    return async (guardianId: string, alertId: string | null) => {
      let language: string | null = null;
      let phone: string | null = null;
      let name: string | null = null;
      try {
        const { data } = await supabase
          .from("profiles")
          .select("language, phone")
          .eq("id", guardianId)
          .maybeSingle();
        language = (data as { language?: string } | null)?.language ?? null;
        phone = (data as { phone?: string } | null)?.phone ?? null;
      } catch {
        language = null;
        phone = null;
      }
      // The name the notification says out loud. Read from the alert row, so a
      // push can only ever name the person the alert is about.
      if (alertId) {
        try {
          const { data: alert } = await supabase
            .from("family_alerts")
            .select("senior_id")
            .eq("id", alertId)
            .maybeSingle();
          const seniorId = (alert as { senior_id?: string } | null)?.senior_id ?? null;
          if (seniorId) {
            const { data: senior } = await supabase
              .from("profiles")
              .select("full_name, share_level")
              .eq("id", seniorId)
              .maybeSingle();
            name = (senior as { full_name?: string } | null)?.full_name ?? null;
            // The level decides whether a device rings at all. At 'checks' the
            // circle sees the verdict when it opens the app and nothing is
            // pushed: a notification says something needs attention now, and at
            // that level nothing was shared for that.
            const level = String((senior as { share_level?: string } | null)?.share_level ?? "checks");
            if (level === "checks") return;
          }
        } catch {
          name = null;
        }
      }
      // The guardian's own language decides the words, not the language of the
      // person who was checked.
      if (push) await push(guardianId, pushPayloadFor(language, { alertId, kind: "threat", name }));
      if (smsOn) await sendSms(phone, smsTextFor(language));
    };
  };

  app.post("/api/v1/scans/analyze", async (req, res) => {
    // A system scan is the project measuring a site on its own account, with
    // no user behind it. It carries the ingest secret and no user reference.
    const systemSecrets = [
      // A dedicated secret. The service role key used to be accepted here too,
      // which meant the one credential that can write anything also unlocked
      // the system-scan path.
      process.env.SYSTEM_SCAN_SECRET?.trim(),
    ].filter((value): value is string => Boolean(value));
    const presented = String(req.headers["x-sussbury-system"] ?? "");
    const systemRequest = presented.length > 0 && systemSecrets.some((secret) => secretsMatch(presented, secret));

    let user: any = null;
    if (!systemRequest) {
      user = await authenticateUser(req, res);
      if (!user) return;
    }
    const scanSource: "user" | "system" = systemRequest ? "system" : "user";

    // Seen: the family screen says «متصل» from this, instead of guessing from
    // nothing. One row by primary key, and a failure never fails the check.
    if (user?.id) {
      try {
        await getSupabaseAdmin()
          .from("profiles")
          .update({ last_seen: new Date().toISOString() })
          .eq("id", user.id);
      } catch (seenError: any) {
        console.warn("[Tersok Last Seen]:", seenError?.message || seenError);
      }
    }

    // One account, so many scans an hour. The IP limiter above is shared by
    // everyone behind one carrier NAT; this is the account's own budget.
    if (user?.id) {
      try {
        const windowStart = new Date(Math.floor(Date.now() / 3600000) * 3600000).toISOString();
        const { data, error } = await getSupabaseAdmin().rpc("rate_limit_hit", {
          p_bucket: `scan:${user.id}`,
          p_window_start: windowStart,
        });
        if (!error && typeof data === "number" && data > 120) {
          return res.status(429).json({ success: false, message: "Too many checks in an hour. Try again in a while." });
        }
      } catch (limitError: any) {
        console.error("[Tersok Scan Limit]:", limitError?.message || limitError);
      }
    }

    const { contentType, content, language = "en", fromPicture: fromPictureRaw, sender: senderRaw } = req.body ?? {};
    // The number a message arrived from, when the app that read it knows it: the
    // Android guard sends the SMS originator, the web box has none. It is used
    // for one comparison and never stored: a phone number is personal data, and
    // the history row must not carry it. A sender id ("CIH") is not a number and
    // the comparison says nothing about it.
    const sender = typeof senderRaw === "string" ? senderRaw.trim().slice(0, 40) : "";
    // A picture check arrives as the text or the link read out of the image, so
    // it takes the same path as a typed one. Only the record says where it came
    // from: the history labels the row by what the person actually did.
    const fromPicture = fromPictureRaw === true;
    // A wallet address is not a link and not a message, whatever box it was
    // pasted into. The web check has one field, so a BTC address pasted there
    // was filed as a message and the history row said the person had checked a
    // message. The shape is the evidence, so it decides the type.
    const submitted = String(content ?? "").trim();
    const typedAsWallet = contentType === "wallet";
    const walletInText = typedAsWallet ? null : walletAddressIn(submitted);
    const isWalletCheck = typedAsWallet || walletInText !== null;

    if (isWalletCheck) {
      // A wallet address is not a page. There is no host to fetch, no title to
      // read and no registration date to look up, so the honest answer is a
      // short one: what the address is, what can be known about it, and what
      // cannot. Saying "safe" or "dangerous" here would be a guess dressed as a
      // measurement.
      const pasted = submitted;
      // A bare address is judged on the whole string, not on a fragment of it, so
      // a malformed address is reported as malformed rather than reclassified as
      // another chain's shape.
      const looksLikeAddress = /^[A-Za-z0-9]+$/.test(pasted) && pasted.length >= 20;
      const chains = looksLikeAddress ? chainsMatching(pasted) : [];
      if (looksLikeAddress && chains.length === 0) {
        return res.status(400).json({
          success: false,
          message: "That looks like a wallet address but its length or characters do not match any chain we know. Check for a missing or extra character.",
        });
      }
      if (chains.length > 1) {
        return res.json({
          success: true,
          scan: { id: "", contentType: recordedContentType("wallet", fromPicture), verdict: "unknown", threatType: "none", riskLevel: "medium", riskScore: null,
            explanation: "WALLET_ADDRESS_AMBIGUOUS", processingStatus: "completed", processedAt: new Date().toISOString(), createdAt: new Date().toISOString() },
          evidence: { signals: [{ code: "WALLET_ADDRESS_AMBIGUOUS", severity: "info", params: { chains: chains.join(", ") } }], sourcesChecked: ["format"], sourcesFailed: [] },
        });
      }
      const wallet = firstWalletAddress(pasted);
      if (!wallet) {
        return res.status(400).json({ success: false, message: "That does not look like a wallet address." });
      }
      const demand = detectWalletDemand(pasted);
      const signals: Signal[] = [{ code: "WALLET_ADDRESS_FORMAT", severity: "info", params: { chain: wallet.chain } }];
      if (demand) signals.push({ code: "CONTENT_WALLET_DEPOSIT", severity: "high", params: { chain: wallet.chain, demand } });
      else signals.push({ code: "WALLET_NO_REPUTATION", severity: "info" });
      const verdict = demand ? "suspicious" : "unknown";

      const supabase = getSupabaseAdmin();
      let scanId = "";
      try {
        const { data } = await supabase
          .from("scan_history")
          .insert({
            user_id: user?.id ?? null,
            source: scanSource,
            content_type: recordedContentType("wallet", fromPicture),
            content_preview: sanitizePreview("wallet", wallet.address),
            verdict,
            threat_type: "none",
            risk_level: verdict === "unknown" ? "medium" : "medium",
            explanation: signals.map((signal) => signal.code).join("; "),
            language_detected: "en",
            risk_score: demand ? 40 : 0,
            confidence_score: 0,
            processing_status: "completed",
            processed_at: new Date().toISOString(),
            processing_error: null,
          })
          .select("id")
          .single();
        scanId = data?.id ?? "";
      } catch (dbErr: any) {
        console.error("[Tersok Scan Record Failed]:", dbErr?.message || dbErr);
      }

      return res.json({
        success: true,
        scan: {
          id: scanId,
          // The response and the row tell one story about the same check.
          contentType: recordedContentType("wallet", fromPicture),
          verdict,
          threatType: "none",
          riskLevel: "medium",
          riskScore: demand ? 40 : null,
          // A wallet address is never called dangerous, so no circle is told.
          familyNotified: false,
          explanation: signals.map((signal) => signal.code).join("; "),
          processingStatus: "completed",
          processedAt: new Date().toISOString(),
          createdAt: new Date().toISOString(),
        },
        evidence: { signals, sourcesChecked: ["format"], sourcesFailed: [], wallet },
      });
    }

    if (contentType === "phone") {
      // A number is checked as a number, not as a one-line message. The registry
      // is the only thing we hold about a number, and the answer says exactly
      // that: what the reports say, or that nothing is on file, which is not the
      // same as safe. The number itself is never stored.
      const typed = String(content ?? "").trim();
      // Checking a number and reporting one are not the same act. Reporting
      // stays mobile-only, because that is where the spam is; checking has to
      // take every Moroccan number, landlines included, or a bank's published
      // customer-service line is refused before the registry can name it.
      const checkable = readMoneyTarget(typed);
      if (checkable?.kind !== "phone") {
        return res.status(400).json({ success: false, code: "bad_phone", message: "That does not look like a phone number." });
      }
      const supabase = getSupabaseAdmin();
      const lookup = await lookupReportedNumber(supabase, typed);
      const summary = lookup.status === "found" ? lookup.summary : null;
      const unavailable = lookup.status === "unavailable";
      const reportCount = summary?.report_count ?? 0;
      const verdict = unavailable
        ? "unknown"
        : summary?.active && reportCount >= 2
          ? "dangerous"
          : summary?.active
            ? "suspicious"
            : "unknown";
      const phoneSignals: Array<{ code: string; severity: string; params?: Record<string, string | number> }> = [];
      if (summary?.active) {
        phoneSignals.push({ code: "PHONE_REPORTED_SPAM", severity: reportCount >= 2 ? "high" : "medium", params: { reports: reportCount } });
        if (reportCount >= 2) phoneSignals.push({ code: "PHONE_MULTIPLE_REPORTS", severity: "high", params: { reports: reportCount } });
        if (summary.spoof_risk) phoneSignals.push({ code: "PHONE_SPOOF_RISK", severity: "medium" });
      } else if (!unavailable) {
        // Looked up, nothing on file. Saying "safe" here would be a lie: nobody
        // has reported it, which is not the same as nobody has been hurt.
        phoneSignals.push({ code: "PHONE_NO_REPORTS", severity: "info" });
      }
      const phoneRiskLevel = verdict === "dangerous" ? "high" : verdict === "suspicious" ? "medium" : "low";

      // The check is a check: it belongs in the history with the others, or the
      // person does a number check and it disappears while a link check of the
      // same minute stays. The number itself is never stored - the row says a
      // number was checked, which type of check it was, and what came back.
      let scanId = "";
      try {
        const { data } = await supabase
          .from("scan_history")
          .insert({
            user_id: user?.id ?? null,
            source: scanSource,
            content_type: recordedContentType("phone", fromPicture),
            content_preview: "",
            verdict,
            threat_type: verdict === "dangerous" || verdict === "suspicious" ? "spam_number" : "none",
            risk_level: phoneRiskLevel,
            explanation: phoneSignals.map((signal) => signal.code).join("; ") || "PHONE_NO_REPORTS",
            language_detected: null,
            risk_score: summary?.active ? (reportCount >= 2 ? 85 : 45) : null,
            confidence_score: 0,
            processing_status: "completed",
            processed_at: new Date().toISOString(),
            processing_error: null,
          })
          .select("id")
          .single();
        scanId = data?.id ?? "";
      } catch (dbErr: any) {
        console.error("[Tersok Scan Record Failed]:", dbErr?.message || dbErr);
      }

      return res.json({
        success: true,
        scan: {
          id: scanId,
          contentType: recordedContentType("phone", fromPicture),
          verdict,
          threatType: verdict === "dangerous" || verdict === "suspicious" ? "spam_number" : "none",
          riskLevel: phoneRiskLevel,
          riskScore: summary?.active ? (reportCount >= 2 ? 85 : 45) : null,
          familyNotified: false,
          explanation: phoneSignals.map((signal) => signal.code).join("; ") || "PHONE_NO_REPORTS",
          processingStatus: "completed",
          processedAt: new Date().toISOString(),
          createdAt: new Date().toISOString(),
        },
        evidence: {
          signals: phoneSignals,
          sourcesChecked: ["registry"],
          sourcesFailed: unavailable ? ["registry"] : [],
          phone: {
            code: summary?.active ? "PHONE_REPORTED_SPAM" : "PHONE_NOT_IN_REGISTRY",
            params: { reports: reportCount },
            raw: typed,
            kind: "mobile",
          },
        },
      });
    }

    if (contentType === "message") {
      // A pasted message is read whole, so unlike a link there is nothing left
      // unverified: the answer is about what the words ask for.
      const pasted = String(content ?? "").trim();
      if (!pasted) {
        return res.status(400).json({ success: false, message: "Paste the message you want checked." });
      }
      if (pasted.length > 5000) {
        return res.status(400).json({ success: false, message: "That message is too long (maximum 5000 characters)." });
      }
      const report = checkMessage(pasted, language, { sender: sender || undefined });
      const proofSignal = report.signals.find((signal) => signal.severity === "proof");
      const supabase = getSupabaseAdmin();
      const senderLookup = sender
        ? await lookupReportedNumber(supabase, sender)
        : { status: "not_phone" as const };
      const numberSummary = senderLookup.status === "found" ? senderLookup.summary : null;
      const reportedNumberLookupUnavailable = senderLookup.status === "unavailable";

      // A link inside a message is still a link. It goes through the same engine
      // the link box uses: the blocklists, the lookalike test, the page itself.
      // Without this a published smish scored "a link exists" and nothing more,
      // while the same address pasted into the link field came back dangerous.
      let linkReport: SignalReport | null = null;
      if (report.link) {
        try {
          const linkUrl = report.link;
          const linkHost = new URL(linkUrl).hostname.replace(/^www\./, "");
          const [linkAge, linkTable, linkDns, linkLead] = await Promise.all([
            lookupDomainAge(linkHost),
            lookupThreatTable(linkUrl, linkHost),
            lookupDns(linkHost),
            lookupDestroyLead(linkHost),
          ]);
          linkReport = await analyzeUrlSignals(linkUrl, {
            domainAgeDays:
              linkAge.status === "known" && typeof linkAge.ageDays === "number" ? linkAge.ageDays : null,
            threatTable: linkTable,
            dns: linkDns,
            leads: [linkLead],
            destination: async (destinationHost: string) => {
              const [age, table] = await Promise.all([
                lookupDomainAge(destinationHost),
                lookupThreatTable(`https://${destinationHost}/`, destinationHost),
              ]);
              return {
                domainAgeDays: age.status === "known" && typeof age.ageDays === "number" ? age.ageDays : null,
                threatTable: table,
              };
            },
          });
        } catch (error: any) {
          console.error("[Tersok Message Link]:", error?.message || error);
        }
      }

      const messageVerdict =
        report.verdict === "dangerous" ? "dangerous" : report.verdict === "suspicious" ? "suspicious" : "safe";
      const linkVerdict = linkReport?.verdict ?? "unknown";
      // A message is only as clean as the link inside it was checked.
      //
      // "unknown" from the link means the link was never verified: the page did
      // not open, a feed was down, or the analysis threw. The URL box already
      // refuses to answer for a link in that state, and this path used to call
      // the whole message safe, so the same address could be "cannot check" in
      // one box and green inside a message. A message carrying a link nobody
      // could check is unverified, whatever its words look like.
      const linkUnverified = Boolean(report.link) && linkVerdict === "unknown";
      const baseRuleVerdict: "dangerous" | "suspicious" | "safe" | "unknown" =
        messageVerdict === "dangerous" || linkVerdict === "dangerous"
          ? "dangerous"
          : messageVerdict === "suspicious" || linkVerdict === "suspicious"
            ? "suspicious"
            : linkUnverified
              ? "unknown"
              : "safe";
      const numberDecision = decideReportedNumber({
        baseVerdict: baseRuleVerdict,
        summary: numberSummary,
        rawNumber: sender || report.phone?.raw || "",
        institutionalClaim: report.signals.some((signal) => signal.code === "MSG_INSTITUTION_CLAIM"),
        lookupUnavailable: reportedNumberLookupUnavailable,
        language,
      });
      const ruleVerdict = numberDecision.verdict;

      // The rules have answered. When their answer is "nothing matched", that is
      // not the same as "this message is fine": it is the rules saying they do
      // not recognise it. Only that case reaches the model, and its answer can
      // raise the verdict but never lower it.
      let ai = null;
      try {
        if (numberDecision.shouldRunAi) {
          ai = await judgeUndecidedMessage({
            text: pasted,
            ruleVerdict,
            linkVerdict,
            severities: report.signals.map((signal) => signal.severity),
            userId: user?.id ?? null,
            store: supabase as any,
          });
        }
      } catch (aiError: any) {
        // A broken model layer must not break the check. The rules answer stands,
        // and the card says the deeper read did not happen.
        console.error("[Tersok AI Judge]:", aiError?.message || aiError);
      }

      const verdict: "dangerous" | "suspicious" | "safe" | "unknown" = ai ? ai.verdict : ruleVerdict;

      // The message's own findings first, then the link's, with a code counted
      // once. The wording of the message stays the subject of the answer.
      const seen = new Set<string>();
      const signals: Signal[] = [];
      const merged = [
        ...report.signals.filter((signal) => signal.code !== "MSG_NOTHING_FOUND"),
        ...(linkReport?.signals ?? []).filter((signal) => signal.code !== "NO_SIGNALS" && signal.code !== "MSG_LINK"),
        ...numberDecision.signals,
      ];
      for (const signal of merged) {
        if (seen.has(signal.code)) continue;
        seen.add(signal.code);
        // The values a sentence needs travel with the signal: dropping them here
        // printed "{brand}" on the card while the brand was known.
        signals.push({
          code: signal.code,
          severity: signal.severity,
          ...(signal.params ? { params: signal.params } : {}),
        });
      }
      if (ai) {
        // The rules' "nothing found" line would contradict an unconfirmed
        // verdict, so it goes when the model layer could not confirm either.
        if (ai.status !== 'decided') {
          for (let index = signals.length - 1; index >= 0; index -= 1) {
            if (signals[index].code === "MSG_NOTHING_FOUND") signals.splice(index, 1);
          }
        }
        for (const signal of signalsForDecision(ai)) {
          if (seen.has(signal.code)) continue;
          seen.add(signal.code);
          signals.push({ code: signal.code, severity: signal.severity });
        }
      }
      // "unknown" means nobody could decide, so it must not be dressed as a low
      // risk finding. The card renders it as "we could not be sure".
      if (signals.length === 0 && (!ai || ai.status === 'decided')) {
        signals.push({ code: "MSG_NOTHING_FOUND", severity: "low" });
      }
      // Both halves answer on one scale: on the link path danger starts at 70,
      // so a message that is dangerous for its words alone reports at least
      // that. A خطر card with 25 on it reads as a bug, not as a warning.
      const mergedScore = Math.max(
        report.riskScore ?? 0,
        linkReport?.riskScore ?? 0,
        numberDecision.riskScore,
        verdict === "dangerous" ? 70 : 0,
      );

      let scanId = "";
      try {
        const { data } = await supabase
          .from("scan_history")
          .insert(
            // The row says what the answer was, when, and where it came from.
            // It does not carry the message: see message-history.ts.
            buildMessageHistoryRow({
              userId: user?.id ?? null,
              source: scanSource,
              verdict,
              signals,
              language,
              detectedLanguage: report.language,
              score: proofSignal ? 100 : mergedScore,
              fromPicture,
              // The host the message pointed at, never the words around it.
              link: report.link,
            }),
          )
          .select("id")
          .single();
        scanId = data?.id ?? "";
      } catch (dbErr: any) {
        console.error("[Tersok Scan Record Failed]:", dbErr?.message || dbErr);
      }

      // A dangerous message tells the family circle by itself. One row per scan,
      // the link inside the message and never its body, and nothing at all when
      // there is no circle to tell.
      const family = await notifyFamily(supabase, {
        seniorId: user?.id ?? null,
        scanId: scanId || null,
        contentType: recordedContentType("message", fromPicture),
        verdict,
        riskLevel: recordedRiskLevel(verdict),
        link: report.link ?? null,
        at: new Date(),
        deliver: pushDeliverer(supabase),
      });

      // The layers the card draws - the playbook family and stage, the
      // consequence and the next step - computed here, from the same signals the
      // verdict came from. One source of truth: the app and the web render what
      // the server decided instead of each rebuilding it.
      const messageExplain = explain({
        report,
        kind: "message",
        domainAgeDays: null,
        reports: numberSummary?.report_count ?? null,
      });
      return res.json({
        success: true,
        explain: {
          playbook: messageExplain.playbook,
          consequence: messageExplain.consequence,
          next: messageExplain.next,
        },
        scan: {
          id: scanId,
          contentType: recordedContentType("message", fromPicture),
          verdict,
          threatType: verdict === "dangerous" ? "phishing" : "none",
          riskLevel: recordedRiskLevel(verdict),
          riskScore: proofSignal ? 100 : verdict === "unknown" ? null : mergedScore,
          // Silent sharing is not acceptable: the screen says the circle was told.
          familyNotified: family.notified,
          // Who decided. This said "rules" for every dangerous or suspicious
          // answer the model produced, because it only ever named the model for
          // a green card, and the model can no longer produce one. The basis now
          // names the layer whose verdict is the one being shown.
          verdictBasis:
            ai && ai.status === "decided" && verdict === ai.verdict ? "model" : "rules",
          explanation: signals.map((signal) => signal.code).join("; ") || "NO_SIGNALS",
          processingStatus: "completed",
          processedAt: new Date().toISOString(),
          createdAt: new Date().toISOString(),
        },
        // What the model layer did, so the app can say it in words instead of
        // guessing from the verdict alone. Null means the rules decided.
        ai: ai
          ? {
              status: ai.status,
              noteCode: ai.noteCode,
              confidence: ai.judgement?.confidence ?? null,
              reasonCode: ai.judgement?.reasonCode ?? null,
              cached: ai.cached,
              latencyMs: ai.latencyMs,
              model: (process.env.CLOUDFLARE_AI_MODEL ?? "").trim() || "@cf/google/gemma-4-26b-a4b-it",
            }
          : null,
        evidence: {
          signals,
          sourcesChecked: senderLookup.status === "not_phone" ? ["message"] : ["message", "reported_numbers"],
          sourcesFailed: reportedNumberLookupUnavailable ? ["reported_numbers"] : [],
          link: report.link,
          phone: report.phone,
          reportedNumber: numberSummary
            ? {
                report_count: numberSummary.report_count,
                category: numberSummary.category,
                score: numberSummary.score,
                active: numberSummary.active,
                multiple_reports: numberSummary.multiple_reports,
                spoof_risk: numberSummary.spoof_risk,
              }
            : null,
        },
      });
    }

    if (contentType !== "url") {
      return res.status(400).json({ success: false, message: "Content type must be 'url', 'wallet' or 'message'." });
    }
    if (!content || typeof content !== "string" || !content.trim()) {
      return res.status(400).json({ success: false, message: "Content must be a non-empty string." });
    }

    const trimmedUrl = content.trim();
    if (trimmedUrl.length > 2000) {
      return res.status(400).json({ success: false, message: "URL is too long (maximum 2000 characters)." });
    }

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(trimmedUrl);
    } catch {
      // The app has always accepted a bare host and prepended https:// to it. The
      // API refused it, which meant the two disagreed about the same input. The
      // rule is now in one place: what the client accepts, the API accepts.
      if (/^[a-z][a-z0-9+.-]*:\/\//i.test(trimmedUrl)) {
        return res.status(400).json({ success: false, message: "Invalid URL format." });
      }
      if (/^(mailto|tel|javascript|data|file|ftp|ws|wss|about|chrome):/i.test(trimmedUrl)) {
        return res.status(400).json({ success: false, message: "Protocol must be http: or https:." });
      }
      try {
        parsedUrl = new URL(`https://${trimmedUrl}`);
      } catch {
        return res.status(400).json({ success: false, message: "Invalid URL format." });
      }
    }
    if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
      return res.status(400).json({ success: false, message: "Protocol must be http: or https:." });
    }
    // Everything after this point works on the same normalized URL the client
    // would have sent, so a bare host is scanned as the address it names.
    const scanUrl = parsedUrl.toString();
    const hostname = parsedUrl.hostname.toLowerCase();
    const validLanguages = ["en", "ar", "fr", "es", "de", "nl"];
    const validatedLanguage = validLanguages.includes(language) ? language : "en";
    const supabase = getSupabaseAdmin();
    // The literal-string check stays as a fast refusal, but the real guard is
    // the resolved address: it also catches 127.0.0.2, decimal IPs, IPv6-mapped
    // forms and any name that points inside the network. The page fetch repeats
    // the check on every redirect hop (see inspectPage).
    if (hostname === "localhost" || hostname.endsWith(".localhost")) {
      return res.status(400).json({ success: false, message: "Localhost scanning is not permitted." });
    }
    try {
      await assertPublicHost(hostname);
    } catch (error: any) {
      const message = String(error?.message || "");
      // The resolver's failure does not always arrive with a code we can read.
      // Measured on the deployed runtime: a plain Error with no code at all, which
      // is why the dead-domain sentence existed in the code and never appeared.
      // So the question "does this name exist at all" is asked again, of a second
      // resolver, instead of being guessed from the shape of the error.
      // A literal address is never a name that failed to resolve: it is an
      // address we refuse to point the scanner at.
      const isLiteralAddress = /^[0-9.]+$/.test(hostname) || hostname.includes(":");
      const dnsAnswer = isLiteralAddress ? "resolves" : await lookupDns(hostname);
      console.error("[Tersok Host Guard] refused", hostname, "|", message, "| dns:", dnsAnswer);
      // A name that does not resolve used to leave as «unknown»: nothing was
      // fetched, so nothing was known. That is wrong for the one case that
      // matters most. A domain registered for a phishing SMS is often served
      // nothing at all, and its name already says what it is: a Moroccan
      // brand's name next to a word that asks for trust. The address is the
      // evidence; the missing page is not a reason to soften it.
      const namedImpersonation = nameOnlyImpersonation(hostname);
      if (namedImpersonation) {
        const namedSignals: Signal[] = [
          { code: "BRAND_IMPERSONATION", severity: "high", params: { brand: namedImpersonation.brand, trust: namedImpersonation.trust } },
          { code: "DNS_NO_RECORD", severity: "info" },
        ];
        const processedAt = new Date().toISOString();
        const namedSummary = `BRAND_IMPERSONATION ${JSON.stringify({ brand: namedImpersonation.brand, trust: namedImpersonation.trust })}; DNS_NO_RECORD`;
        let namedScanId = "";
        try {
          const { data } = await supabase
            .from("scan_history")
            .insert({
              user_id: user?.id ?? null,
              source: scanSource,
              content_type: recordedContentType("url", fromPicture),
              content_preview: sanitizePreview("url", scanUrl),
              verdict: "dangerous",
              threat_type: "phishing",
              risk_level: "high",
              explanation: namedSummary,
              language_detected: validatedLanguage,
              risk_score: 88,
              confidence_score: null,
              processing_status: "completed",
              processed_at: processedAt,
              processing_error: null,
            })
            .select("id")
            .single();
          namedScanId = data?.id ?? "";
        } catch (namedErr: any) {
          console.error("[Tersok Scan Record Failed]:", namedErr?.message || namedErr);
        }
        return res.json({
          success: true,
          scan: {
            id: namedScanId,
            contentType: recordedContentType("url", fromPicture),
            verdict: "dangerous",
            threatType: "phishing",
            riskLevel: "high",
            riskScore: 88,
            familyNotified: false,
            explanation: namedSummary,
            processingStatus: "completed",
            processedAt,
            createdAt: processedAt,
          },
          evidence: {
            signals: namedSignals,
            sourcesChecked: [],
            sourcesFailed: [],
            domainAge: { status: "unknown", domain: registrableDomain(hostname) },
            redirects: [],
          },
          incidentId: null,
          notificationId: null,
        });
      }
      if (message.includes("HOST_NOT_RESOLVING") || dnsAnswer === "no-record") {
        // A name that does not resolve is a fact about the address, not a
        // failure of the check. It used to leave as a 400, so the link box and
        // the message box answered the same input two different ways: one with
        // an error the app had to special-case, one with a verdict. Both answer
        // the same now - 200, the verdict nobody can stand behind (unknown), and
        // one sentence - so a dead domain is a result, not a fault.
        const deadSignals = [{ code: "DNS_NO_RECORD", severity: "info" as const }];
        const processedAt = new Date().toISOString();
        let deadScanId = "";
        try {
          const { data } = await supabase
            .from("scan_history")
            .insert({
              user_id: user?.id ?? null,
              source: scanSource,
              content_type: recordedContentType("url", fromPicture),
              content_preview: sanitizePreview("url", scanUrl),
              verdict: "unknown",
              threat_type: "none",
              risk_level: "medium",
              explanation: "DNS_NO_RECORD",
              language_detected: validatedLanguage,
              risk_score: null,
              confidence_score: null,
              processing_status: "completed",
              processed_at: processedAt,
              processing_error: null,
            })
            .select("id")
            .single();
          deadScanId = data?.id ?? "";
        } catch (deadErr: any) {
          console.error("[Tersok Scan Record Failed]:", deadErr?.message || deadErr);
        }
        return res.json({
          success: true,
          scan: {
            id: deadScanId,
            contentType: recordedContentType("url", fromPicture),
            verdict: "unknown",
            threatType: "none",
            riskLevel: "medium",
            riskScore: null,
            familyNotified: false,
            explanation: "DNS_NO_RECORD",
            processingStatus: "completed",
            processedAt,
            createdAt: processedAt,
          },
          evidence: {
            signals: deadSignals,
            sourcesChecked: [],
            sourcesFailed: [],
            domainAge: { status: "unknown", domain: registrableDomain(hostname) },
            redirects: [],
          },
          incidentId: null,
          notificationId: null,
        });
      }
      if (dnsAnswer === "unknown") {
        return res.status(503).json({
          success: false,
          message: "We could not resolve that address just now, so it was not checked. Try again in a moment.",
        });
      }
      return res.status(400).json({ success: false, message: "That address is not a public one, so it cannot be scanned." });
    }
    if (parsedUrl.username || parsedUrl.password) {
      return res.status(400).json({ success: false, message: "URLs with embedded authentication are not permitted." });
    }

    let scanId = "";

    try {
      const { data: scanData, error: scanInsertError } = await supabase
        .from("scan_history")
        .insert({
          user_id: user?.id ?? null,
          source: scanSource,
          content_type: recordedContentType("url", fromPicture),
          content_preview: sanitizePreview("url", scanUrl),
          verdict: "suspicious",
          threat_type: "none",
          risk_level: "medium",
          explanation: "Scan started.",
          language_detected: validatedLanguage,
          risk_score: 0,
          confidence_score: 0,
          processing_status: "queued",
          processed_at: null,
          processing_error: null,
        })
        .select("id")
        .single();

      if (scanInsertError || !scanData) {
        // The history row is bookkeeping. Losing it must not cost the caller
        // the verdict they asked for, so the scan runs and the failure is
        // logged loudly instead of being swallowed.
        console.error("[Tersok Scan Record Failed]: insert rejected:", scanInsertError?.message || "no row returned");
        scanId = "";
      } else {
        scanId = scanData.id;
      }
    } catch (dbErr: any) {
      console.error("[Tersok Scan Record Failed]:", dbErr?.message || dbErr);
      scanId = "";
    }

    if (scanId) {
      await supabase.from("scan_history").update({ processing_status: "processing" }).eq("id", scanId);
    }

    // Signals: each one is measured, or reported as unavailable. None is guessed.
    const [domainAge, threatTable, dns, destroyLead] = await Promise.all([
      lookupDomainAge(hostname),
      lookupThreatTable(scanUrl, hostname),
      lookupDns(hostname),
      lookupDestroyLead(hostname),
    ]);
    let report: SignalReport;
    try {
      // The brand pages a copy is built from, read from the database. A table
      // that is missing or empty falls back to the seven captured pages in the
      // code, and says so in the log rather than passing in silence.
      // The Supabase client's generic type is deeper than the store needs, and
      // asking TypeScript to expand it here costs more than the check is worth:
      // the store takes the two methods it uses.
      const brandTemplates = await loadBrandTemplates(supabase as unknown as TemplateStore);
      if (brandTemplates.source === 'code') {
        console.warn("[Tersok Templates]: using the code constant:", brandTemplates.reason);
      }

      report = await analyzeUrlSignals(scanUrl, {
        templates: brandTemplates.templates,
        domainAgeDays:
          domainAge.status === "known" && typeof domainAge.ageDays === "number" ? domainAge.ageDays : null,
        threatTable,
        dns,
        // The live lead for the host itself. The destination a link lands on is
        // asked the same question through the table above, but not through the
        // live check: one extra request per scan is the budget, and the host a
        // person was shown is the one they can see.
        leads: [destroyLead],
        // A link that leaves the host is judged where it lands, too.
        destination: async (destinationHost: string) => {
          const [age, table] = await Promise.all([
            lookupDomainAge(destinationHost),
            lookupThreatTable(`https://${destinationHost}/`, destinationHost),
          ]);
          return {
            domainAgeDays: age.status === "known" && typeof age.ageDays === "number" ? age.ageDays : null,
            threatTable: table,
          };
        },
      });
    } catch (error: any) {
      console.error("[Tersok Signal Error]:", error?.message || error);
      await markScanAsFailed(scanId, error?.message || "SIGNAL_ERROR");
      return res.status(503).json({ success: false, scanId, message: "The checks could not run. Try again in a moment." });
    }

    const threatType = report.signals.some(
      (signal) =>
        signal.code === "LISTED_BLOCKLIST" ||
        signal.code === "BRAND_IMPERSONATION" ||
        signal.code === "PAGE_PASSWORD_FIELD" ||
        signal.code === "PAGE_CARD_FIELD"
    )
      ? "phishing"
      : "none";
    // "unknown" means the page was never checked, so it must not be filed as
    // low risk next to sites that were checked and came back clean.
    const riskLevel =
      report.verdict === "dangerous"
        ? "high"
        : report.verdict === "suspicious" || report.verdict === "unknown"
          ? "medium"
          : "low";

    // Compact fallback for anything that is not the app UI (history CSV, API
    // consumers). The app renders its own localized sentence per code.
    const englishSummary =
      report.signals
        .filter((signal) => signal.severity !== "info")
        .map((signal) => signal.code + (signal.params ? " " + JSON.stringify(signal.params) : ""))
        .join("; ") || "NO_SIGNALS";

    const processedAt = new Date().toISOString();
    if (scanId) try {
      const { error: updateError } = await supabase
        .from("scan_history")
        .update({
          verdict: report.verdict,
          threat_type: threatType,
          risk_level: riskLevel,
          risk_score: report.riskScore,
          confidence_score: null,
          explanation: englishSummary,
          processing_status: "completed",
          processed_at: processedAt,
          processing_error: report.sourcesFailed.length ? "Feeds unavailable: " + report.sourcesFailed.join(", ") : null,
        })
        .eq("id", scanId);
      if (updateError) throw new Error(updateError.message);
    } catch (error: any) {
      console.error("[Tersok Scan Record Failed]: final update rejected:", error?.message || error);
    }

    if (scanId) try {
      const evidenceRows = report.signals.map((signal) => ({
        scan_id: scanId,
        evidence_type: "signal",
        title: signal.code,
        value: signal.params ? JSON.stringify(signal.params) : null,
        source: "deterministic",
        verification_status: "measured",
        confidence: signal.severity === "high" ? 100 : signal.severity === "medium" ? 60 : 20,
        forensic_layer: "rules",
      }));
      if (evidenceRows.length > 0) await supabase.from("scan_evidence").insert(evidenceRows);
    } catch (evidenceError) {
      console.warn("[Tersok Evidence Insert Warning]:", evidenceError);
    }

    if (scanId) try {
      await supabase.rpc("process_scan", { p_scan_id: scanId });
    } catch (rpcError) {
      console.warn("[Tersok RPC process_scan warning]:", rpcError);
    }

    let incidentId: string | null = null;
    let notificationId: string | null = null;
    if (scanId) try {
      const { data: incident } = await supabase
        .from("incident_cases")
        .select("id")
        .eq("related_scan", scanId)
        .maybeSingle();
      if (incident) {
        incidentId = incident.id;
        const { data: notification } = await supabase
          .from("notifications")
          .select("id")
          .eq("incident_id", incident.id)
          .maybeSingle();
        if (notification) notificationId = notification.id;
      }
    } catch (incidentError) {
      console.warn("[Tersok Incident Query Warning]:", incidentError);
    }

    // The verdict is on the row now, so the circle can be told. Nothing happens
    // for a warning, for a safe page, or for an account with no guardian.
    const family = await notifyFamily(supabase, {
      seniorId: user?.id ?? null,
      scanId: scanId || null,
      contentType: recordedContentType("url", fromPicture),
      verdict: report.verdict,
      riskLevel,
      link: scanUrl,
      at: new Date(),
      deliver: pushDeliverer(supabase),
    });

    // The block decision, on the facts this route already measured: the RDAP
    // domain age, the redirect chain the page walk followed, and the engine's
    // own verdict. Nothing is measured twice and nothing is invented: a fact the
    // scan could not get simply does not contribute.
    // Which body listed this host, when the listing came from one whose finding
    // stands on its own. A community feed sets nothing here, so it still only
    // raises suspicion.
    const authoritativeFeed =
      report.signals
        .filter(
          (signal) =>
            signal.code === "LISTED_BLOCKLIST" &&
            signal.severity === "high" &&
            isAuthoritativeFeed(String((signal.params as any)?.source ?? "")),
        )
        .map((signal) => String((signal.params as any)?.source))[0] ?? null;

    // The company this host keeps, read from the feeds: a registration that
    // carries a whole set of listed addresses is one campaign. It is evidence
    // about the host and a supporting signal; it never blocks on its own.
    const hostFamily = await findHostFamily(supabase, hostname);
    if (hostFamily) {
      report.signals.push({
        code: "CAMPAIGN_NETWORK",
        severity: "info",
        params: {
          count: hostFamily.size,
          source: hostFamily.source,
          others: hostFamily.others.join("، "),
        },
      });
    }

    const blockFacts = fromLinkScan({
      domainAge,
      redirects: report.redirects ?? [],
      campaignNetwork: hostFamily ? hostFamily.size : null,
      authoritativeFeed,
      engineVerdict:
        report.verdict === "dangerous"
          ? "dangerous"
          : report.verdict === "suspicious"
            ? "suspicious"
            : report.verdict === "safe"
              ? "clean"
              : "unknown",
    });
    const blockSignals = toSignals(blockFacts);
    const blockScore = scoreRisk(blockSignals);
    const blockDecision = decide({
      score: blockScore.score,
      signalsUsed: blockScore.signalsUsed,
      evidence: conclusiveEvidence(blockFacts),
      signals: blockSignals,
      level: DEFAULT_BLOCKING_LEVEL,
    });

    // The same layers the message path sends, built from the link's own signals:
    // the playbook family and stage, the consequence and the next step.
    const linkExplain = explain({
      report: {
        verdict: report.verdict === "dangerous" ? "dangerous" : report.verdict === "suspicious" ? "suspicious" : "clean",
        riskScore: report.riskScore,
        signals: report.signals as never,
        link: scanUrl,
        language,
        phone: null,
      },
      domainAgeDays: domainAge.status === "known" && typeof domainAge.ageDays === "number" ? domainAge.ageDays : null,
      reports: null,
    });

    return res.json({
      success: true,
      explain: {
        playbook: linkExplain.playbook,
        consequence: linkExplain.consequence,
        next: linkExplain.next,
      },
      block: {
        score: blockScore.score,
        signals: blockScore.contributions.map((row) => ({ code: row.code, points: Math.round(row.points) })),
        band: blockDecision.band,
        autoBlock: blockDecision.autoBlock,
        evidence: blockDecision.evidence,
        // The feed that made the finding, so the record names the body and not
        // just "a list".
        evidenceFeed: authoritativeFeed,
        // The family the host belongs to, when a feed lists one. Named here and
        // never inside `evidence`, because a family is not conclusive evidence
        // and must not be able to block a host on its own.
        family: hostFamily,
        level: blockDecision.level,
      },
      scan: {
        id: scanId,
        contentType: recordedContentType("url", fromPicture),
        verdict: report.verdict,
        threatType,
        riskLevel,
        riskScore: report.riskScore,
        familyNotified: family.notified,
        explanation: englishSummary,
        processingStatus: "completed",
        processedAt,
        createdAt: processedAt,
      },
      evidence: {
        signals: report.signals,
        sourcesChecked: report.sourcesChecked,
        sourcesFailed: report.sourcesFailed,
        domainAge,
        redirects: report.redirects ?? [],
      },
      incidentId,
      notificationId,
    });
  });


  // Daily ingest of Tersok's own threat table. Called by Vercel Cron, which
  // sends the CRON_SECRET as an Authorization bearer when the variable is set
  // on the project; the same secret runs the job by hand. Every attempt writes
  // a row to threat_feed_runs, including the failures, so a silent stale table
  // is not possible.
  // One source per path, so the cron can pull them separately: a single call
  // that pulls every feed at once left no margin inside the function's budget.
  const ingestHandler = async (req: any, res: any) => {
    // The shared secret is the only way in. A header is something any caller
    // can type, so a platform-looking header is not authentication: Vercel's
    // own cron sends `Authorization: Bearer $CRON_SECRET`, which is this check.
    const secret = (process.env.CRON_SECRET ?? process.env.INGEST_SECRET)?.trim();
    const presented = String(req.headers.authorization ?? "");
    const authorized = Boolean(secret) && secretsMatch(presented, `Bearer ${secret}`);
    if (!authorized) {
      return res.status(401).json({ success: false, message: "Not authorized." });
    }

    // The monthly brand verification cannot run inside a sixty-second function, so
    // it is handed to the long-running service on the first of the month.
    if (new Date().getUTCDate() === 1 && process.env.VERIFY_SERVICE_URL) {
      fetch(`${process.env.VERIFY_SERVICE_URL.replace(/\/$/, "")}/api/v1/internal/verify-brands`, {
        method: "POST",
        headers: { Authorization: `Bearer ${(process.env.CRON_SECRET ?? process.env.INGEST_SECRET ?? "").trim()}` },
      }).catch((error: any) => console.error("[Tersok Brand Verify] could not reach the service:", error?.message));
    }

    const supabase = getSupabaseAdmin();
    // The rate-limit windows are only useful for the window they count. This run
    // happens once a day, which is often enough to keep the table at a few rows.
    try {
      await supabase
        .from("rate_limit_windows")
        .delete()
        .lt("window_start", new Date(Date.now() - 60 * 60 * 1000).toISOString());
    } catch (cleanupError: any) {
      console.error("[Tersok Rate Window Cleanup]:", cleanupError?.message || cleanupError);
    }
    const readIngestSources = (columns: string) =>
      supabase
        .from("threat_sources")
        .select(columns)
        .eq("enabled", true)
        .in("commercial_use", [...LICENSED_COMMERCIAL_USE]);
    // The validators are what a conditional request needs. A database that has
    // not had the migration adding them still pulls every feed, it just cannot
    // answer 304: refusing to pull at all would be a worse trade.
    let { data: sources, error: sourcesError }: { data: any[] | null; error: { message?: string } | null } =
      await readIngestSources("name,url,kind,commercial_use,fallback_url,etag,last_modified");
    if (sourcesError && /etag|last_modified/i.test(sourcesError.message)) {
      ({ data: sources, error: sourcesError } = await readIngestSources("name,url,kind,commercial_use,fallback_url"));
    }
    if (sourcesError) {
      return res.status(500).json({ success: false, message: "Could not read threat sources.", error: sourcesError.message });
    }

    // Each source is pulled on its own, so one slow feed cannot eat another's
    // budget: the cron calls this endpoint once per source (see vercel.json),
    // and a call with no ?source= still pulls everything for a manual run.
    //
    // The pull itself lives in threat-pull.ts: the conditional request, the
    // 304 and the flood guard are the parts that used to be untestable, and
    // they are the parts a feed's own documentation asks us to get right.
    const pullSource = (source: any, budgetMs = 45000) =>
      pullThreatSource({ supabase, source, budgetMs });

    const recordSkippedSource = async (name: string, message: string) => {
      const at = new Date().toISOString();
      try {
        await supabase.from("threat_feed_runs").insert({
          source: name,
          started_at: at,
          finished_at: at,
          ok: false,
          error: message,
        });
        await supabase.from("feed_alerts").insert({ source: name, message });
      } catch (skipError: any) {
        console.error("[Tersok Ingest Skip Record]:", skipError?.message || skipError);
      }
    };

    const only = String(req.params?.source ?? req.query.source ?? "").trim();
    // A source with no feed behind it (a list seeded by hand) has nothing to
    // fetch. Pulling it would write a failed run and raise an alert every day
    // for a source that is working exactly as intended.
    const fetchable = (sources ?? [])
      .filter((source: any) => isCommerciallyUsable(source.commercial_use))
      .filter((source: any) => /^https?:\/\//i.test(String(source.url ?? "")));
    const selected = only ? fetchable.filter((source) => source.name === only) : fetchable;
    if (only && selected.length === 0) {
      return res.status(404).json({ success: false, message: "No enabled source with that name." });
    }

    // The function is killed at sixty seconds, so the run keeps its own clock.
    // A source that will not fit is recorded as skipped with an alert instead of
    // being cut off in silence: a table fed by the one small feed that did fit
    // looks fresh while the rest of it rots.
    const budgetMs = Number(process.env.INGEST_BUDGET_MS ?? 45000);
    const deadline = Date.now() + budgetMs;
    const results: any[] = [];
    for (const source of selected) {
      const remaining = deadline - Date.now();
      if (remaining < 8000) {
        const message = "skipped: not enough time left in this function";
        await recordSkippedSource(source.name, message);
        results.push({ source: source.name, ok: false, skipped: true, error: message });
        continue;
      }
      results.push(await pullSource(source, remaining));
    }

    return res.json({ success: true, sources: selected.length, results });
  };

  app.all("/api/v1/internal/ingest", ingestHandler);
  app.all("/api/v1/internal/ingest/:source", ingestHandler);

  // Rebuild the offline snapshot from the entries the feeds just wrote. Its own
  // cron, after the last pull of the day, so the aggregate never competes with
  // an ingest call for the function's sixty seconds.
  //
  // It exists because nothing called the rebuild: the feeds ran every night and
  // the snapshot kept its old build time, and the filter served that old list
  // as if it were current. A failure here is written to feed_alerts as well as
  // the log, so a rebuild that dies every night shows up on the dashboard
  // instead of looking like a quiet success.
  app.all("/api/v1/internal/refresh-hosts", async (req, res) => {
    const secret = (process.env.CRON_SECRET ?? process.env.INGEST_SECRET)?.trim();
    const presented = String(req.headers.authorization ?? "");
    if (!secret || presented !== `Bearer ${secret}`) {
      return res.status(401).json({ success: false, message: "Not authorized." });
    }
    const startedAt = Date.now();
    try {
      const supabase = getSupabaseAdmin();
      const { data: version, error } = await supabase.rpc("refresh_threat_hosts_cache");
      if (error) throw new Error(error.message);
      const { data: row } = await supabase
        .from("threat_hosts_cache")
        .select("version,host_count,built_at")
        .order("built_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      return res.json({
        success: true,
        version: version ?? row?.version ?? null,
        hosts: row?.host_count ?? null,
        built_at: row?.built_at ?? null,
        ms: Date.now() - startedAt,
      });
    } catch (error: any) {
      const message = error?.message || "The snapshot could not be rebuilt.";
      console.error("[Tersok Hosts Refresh]:", message);
      try {
        await getSupabaseAdmin().from("feed_alerts").insert({ source: "threat_hosts_cache", message });
      } catch (alertError: any) {
        console.error("[Tersok Hosts Refresh] the failure could not be recorded:", alertError?.message || alertError);
      }
      return res.status(503).json({ success: false, message });
    }
  });

  // The scam radar, on the same clock as the feed jobs.
  //
  // It reads public Moroccan sources once a day and writes what is new to
  // `radar_candidates` as unreviewed rows. Nothing here publishes: a candidate
  // waits for a person. It runs in its own handler with its own try/catch so a
  // source that hangs, or a database that refuses a write, is a row in the run
  // log and never a failed feed pull.
  app.all("/api/v1/internal/radar", async (req, res) => {
    const secret = (process.env.CRON_SECRET ?? process.env.INGEST_SECRET)?.trim();
    const presented = String(req.headers.authorization ?? "");
    if (!(Boolean(secret) && secretsMatch(presented, `Bearer ${secret}`))) {
      return res.status(401).json({ success: false, message: "Not authorized." });
    }
    try {
      const only = String(req.query.sources ?? "").split(",").map((id) => id.trim()).filter(Boolean);
      const limit = Number(req.query.limit ?? 0) || 0;
      const dryRun = String(req.query.dry_run ?? "") === "1";
      const radar = await runRadar({
        supabaseUrl: process.env.SUPABASE_URL?.trim(),
        supabaseKey: process.env.SUPABASE_SERVICE_ROLE_KEY?.trim(),
        only,
        limit,
        dryRun,
        deadlineMs: 45_000,
        sourceBudgetMs: 15_000,
        concurrency: 6,
      });
      return res.status(radar.status === "failed" ? 500 : 200).json({ success: radar.status !== "failed", radar });
    } catch (error: any) {
      // runRadar does not throw; this is the belt to that braces, so the cron
      // reply is always JSON with a reason in it.
      console.error("[Tersok Radar]:", error?.message || error);
      return res.status(500).json({ success: false, message: "The radar run could not finish.", error: error?.message || String(error) });
    }
  });

  // Domain registration age (RDAP). Returns status "unknown" rather than a
  // guess when the registry cannot be reached.
  const domainAgeLimiter = createRateLimiter({ windowMs: 60 * 1000, max: 30, keyPrefix: "domain-age" });

  app.get("/api/v1/domain-age", domainAgeLimiter, async (req, res) => {
    const domain = normalizeDomain(String(req.query.domain ?? ""));
    if (!domain) {
      return res.status(400).json({ error: "Bad Request", message: "Provide a valid 'domain' query parameter." });
    }
    const result = await lookupDomainAge(domain);
    return res.json({ success: true, ...result });
  });


  /**
   * Deleting an account means deleting it.
   *
   * The rows go first, from the leaves upward, and the auth user goes last. That
   * order is the one that cannot half-fail in a way that hurts: if the auth delete
   * fails, the person's data is already gone and what is left is an empty account
   * they can try again on; if any row delete fails, we stop before touching auth,
   * so the person keeps a working login and nothing is orphaned behind it.
   *
   * Nothing here is a soft delete, an anonymised copy or an analytics record.
   */
  // The feedback loop. A person tells us whether the verdict was right, and says
  // in so many words whether we may keep the message to learn from. Only that
  // yes writes a row: a scan on its own never becomes a training example.
  app.post("/api/v1/feedback", moneyLimiter, async (req, res) => {
    const user = await authenticateUser(req, res);
    if (!user) return;

    const pepper = (process.env.FEEDBACK_PEPPER ?? "").trim();
    if (!pepper) {
      console.error("[Tersok Feedback] FEEDBACK_PEPPER is not set; the feedback was refused rather than stored without a deletion handle.");
      return res.status(503).json({ success: false, message: "Feedback is not available right now." });
    }

    const result = buildLearningRow(
      {
        // The screen sends `content`; the older field name was `message`. Both are the
        // same text, and a check that answered one shape and refused the other stored
        // nothing at all.
        message: req.body?.message ?? req.body?.content,
        productVerdict: req.body?.productVerdict,
        agreed: req.body?.agreed,
        correction: req.body?.correction,
        note: req.body?.note,
        language: req.body?.language,
        model: req.body?.model,
        contentKind: req.body?.contentKind,
        score: req.body?.score,
        signals: req.body?.signals,
        reason: req.body?.reason,
        // Strictly true. Anything else, including a missing field, stores nothing.
        consent: req.body?.consent === true,
      },
      { userId: user.id, pepper },
    );

    // The compiler has no strict null checks here, so the union is narrowed by
    // the field that only the refusal carries.
    if ("reason" in result) {
      const status = result.reason === "no_pepper" ? 503 : 400;
      return res.status(status).json({ success: false, reason: result.reason });
    }

    try {
      const supabase = getSupabaseAdmin();
      let { error } = await supabase.from("learning_feedback").insert(result.row);
      // A deployment that has not run supabase_migration_learning_feedback_detail
      // has no risk_score, signals or reason column. The row is still worth
      // keeping without them, so the detail is dropped once, loudly, and the
      // rest of the answer is stored.
      if (error && /risk_score|signals|reason|column .* does not exist/i.test(error.message)) {
        console.warn("[Tersok Feedback] detail columns missing, storing the row without them:", error.message);
        const { risk_score, signals, reason, ...base } = result.row as unknown as Record<string, unknown>;
        void risk_score; void signals; void reason;
        const retry = await supabase.from("learning_feedback").insert(base);
        error = retry.error;
      }
      if (error) throw new Error(error.message);
      return res.json({ success: true, stored: true });
    } catch (error: any) {
      console.error("[Tersok Feedback]:", error?.message || error);
      return res.status(503).json({ success: false, message: "The feedback could not be saved. Try again in a moment." });
    }
  });

  // How many examples exist, and how many of them say we were wrong. Two
  // numbers, no texts: this is the measure the screen shows, and it is the same
  // for everyone because it says nothing about anyone.
  app.get("/api/v1/learning/stats", async (req, res) => {
    const user = await authenticateUser(req, res);
    if (!user) return;

    try {
      const supabase = getSupabaseAdmin();
      const count = async (filter: "all" | "agreed" | "disagreed") => {
        let query = supabase.from("learning_feedback").select("id", { count: "exact", head: true });
        if (filter === "agreed") query = query.eq("agreed", true);
        if (filter === "disagreed") query = query.eq("agreed", false);
        const { count: value, error } = await query;
        if (error) throw new Error(error.message);
        return value ?? 0;
      };
      const [total, agreed, disagreed] = await Promise.all([count("all"), count("agreed"), count("disagreed")]);
      return res.json({ success: true, total, agreed, disagreed });
    } catch (error: any) {
      console.error("[Tersok Learning Stats]:", error?.message || error);
      return res.status(503).json({ success: false, message: "The count is not available right now." });
    }
  });

  // The emergency button. It lives on the server for one reason: the row and
  // the push have to be one act. The screen used to insert the row itself, so
  // an SOS reached the guardian only if the guardian opened the app - which is
  // the one moment they are not looking.
  const sosHandler = async (req: any, res: any) => {
    const user = await authenticateUser(req, res);
    if (!user) return;

    // A button pressed twice, or a page reloaded mid-countdown, is one SOS.
    if (user.id) {
      try {
        const windowStart = new Date(Math.floor(Date.now() / 60000) * 60000).toISOString();
        const { data } = await getSupabaseAdmin().rpc("rate_limit_hit", {
          p_bucket: `sos:${user.id}`,
          p_window_start: windowStart,
        });
        if (typeof data === "number" && data > 3) {
          return res.status(429).json({ success: false, code: "too_many", message: "An SOS was already sent. Give it a minute." });
        }
      } catch (limitError: any) {
        console.error("[Tersok SOS Limit]:", limitError?.message || limitError);
      }
    }

    const lat = Number(req.body?.lat);
    const lng = Number(req.body?.lng);
    const accuracy = Number(req.body?.accuracy);
    const hasLocation =
      Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;

    try {
      const supabase = getSupabaseAdmin();
      // The write is an RPC: the row, the circle and the caller's identity are
      // decided inside the database, not by anything the browser sent.
      // raise_sos reads the guardian from auth.uid(), so it is called as the
      // person and not as the service role: with the service key auth.uid() is
      // null and the function refuses, which is why this button answered 503.
      const { data, error } = await userScopedClient(bearerToken(req)).rpc("raise_sos", {
        p_lat: hasLocation ? lat : null,
        p_lng: hasLocation ? lng : null,
        p_accuracy: hasLocation && Number.isFinite(accuracy) ? accuracy : null,
      });
      if (error) throw new Error(error.message);
      const result = (data ?? {}) as { ok?: boolean; reason?: string; alert_id?: string; guardian_id?: string };
      if (!result.ok || !result.alert_id) {
        return res.status(409).json({ success: false, code: result.reason || "no_circle", message: "There is no family circle to tell yet." });
      }

      // The push is the alert. If it fails, the row still exists and the screen
      // still says it was sent, because it was: the guardian will see it.
      let notified = false;
      try {
        const push = buildPushDeliverer(supabase);
        if (push) {
          let language: string | null = null;
          let name: string | null = null;
          try {
            const { data: guardian } = await supabase
              .from("profiles")
              .select("language")
              .eq("id", result.guardian_id ?? "")
              .maybeSingle();
            language = (guardian as { language?: string } | null)?.language ?? null;
            const { data: senior } = await supabase
              .from("profiles")
              .select("full_name")
              .eq("id", user.id)
              .maybeSingle();
            name = (senior as { full_name?: string } | null)?.full_name ?? null;
          } catch {
            language = null;
          }
          const sent = await push(result.guardian_id as string, pushPayloadFor(language, {
            alertId: result.alert_id,
            kind: "sos",
            name,
          }));
          notified = Number(sent?.sent ?? 0) > 0;
        }
      } catch (pushError: any) {
        console.error("[Tersok SOS Push]:", pushError?.message || pushError);
      }

      return res.json({
        success: true,
        alertId: result.alert_id,
        notified,
        // Said out loud so the screen can tell the person the truth: an SOS
        // recorded with no device to ring is still recorded.
        hasLocation,
      });
    } catch (error: any) {
      console.error("[Tersok SOS]:", error?.message || error);
      return res.status(503).json({ success: false, message: "The SOS could not be sent. Try again." });
    }
  };

  // Family invites: the ones this person sent, and the one waiting for them.
  //
  // The screen read family_invites itself, and the table is closed to the
  // browser (RLS on, no policy, no grant), so the list was always empty and
  // nobody noticed, because an empty list looks like "no invites yet". The
  // filter comes from the token: an invite is visible to the guardian who sent
  // it, and to the person whose own address it names. Nothing here can be used
  // to ask whether somebody else's address has an invite.
  app.get("/api/v1/family/invites", async (req, res) => {
    const user = await authenticateUser(req, res);
    if (!user) return;

    try {
      const supabase = getSupabaseAdmin();
      const { data: sent, error } = await supabase
        .from("family_invites")
        .select("token, code, invitee_phone, invitee_email, relationship, share_level, expires_at, accepted_at, created_at")
        .eq("guardian_id", user.id)
        .is("accepted_at", null)
        .order("created_at", { ascending: false })
        .limit(10);
      if (error) throw new Error(error.message);

      const { data: profile } = await supabase
        .from("profiles")
        .select("phone")
        .eq("id", user.id)
        .maybeSingle();
      const email = String(user.email ?? "").trim().toLowerCase();
      const phone = String((profile as { phone?: string | null } | null)?.phone ?? "").trim();
      const nowIso = new Date().toISOString();

      const incoming: Array<Record<string, unknown>> = [];
      const collect = async (column: "invitee_email" | "invitee_phone", value: string) => {
        if (!value) return;
        const { data } = await supabase
          .from("family_invites")
          .select("token, code, relationship, share_level, expires_at, created_at")
          .eq(column, value)
          .is("accepted_at", null)
          .gt("expires_at", nowIso)
          .limit(5);
        for (const row of (data ?? []) as Array<Record<string, unknown>>) {
          if (!incoming.some((seen) => seen.token === row.token)) incoming.push(row);
        }
      };
      await collect("invitee_email", email);
      await collect("invitee_phone", phone);

      return res.json({ success: true, sent: sent ?? [], incoming });
    } catch (error: any) {
      console.error("[Tersok Family Invites]:", error?.message || error);
      return res.status(503).json({ success: false, code: "invites_failed", message: "The invites could not be read." });
    }
  });

  // Minting an invite.
  //
  // The database function does the work and decides who may call it, and it runs
  // with the caller's own token so auth.uid() is the person inviting, not the
  // service role. Two ways in, because two things identify a person: an address
  // or a phone number, and invites are by number in the app that matters most.
  app.post("/api/v1/family/invites", async (req, res) => {
    const user = await authenticateUser(req, res);
    if (!user) return;
    const email = String(req.body?.email ?? "").trim().toLowerCase();
    const phone = String(req.body?.phone ?? "").trim();
    if (!email && !phone) {
      return res.status(400).json({ success: false, code: "missing_target", message: "Send an address or a phone number." });
    }
    try {
      const asUser = userScopedClient(bearerToken(req));
      const { data, error } = email
        ? await asUser.rpc("create_family_invite", { p_email: email })
        : await asUser.rpc("create_family_invite_by_phone", { p_phone: phone });
      if (error) {
        const message = String(error.message ?? "");
        const code = /own account/i.test(message)
          ? "own_account"
          : /email address is required|phone/i.test(message)
            ? "bad_target"
            : "invite_failed";
        return res.status(code === "invite_failed" ? 503 : 422).json({ success: false, code, message });
      }
      const row = (Array.isArray(data) ? data[0] : data) as { token?: string; code?: string; expires_at?: string } | null;
      if (!row?.code) {
        return res.status(503).json({ success: false, code: "invite_failed", message: "The invite was not created." });
      }
      return res.json({ success: true, invite: { code: row.code, expiresAt: row.expires_at ?? null } });
    } catch (error: any) {
      return res.status(503).json({ success: false, code: "invite_failed", message: error?.message ?? "The invite was not created." });
    }
  });

  // Blocked senders: the list a guardian keeps for someone they watch.
  //
  // The table has been in the schema since the first migration and nothing has
  // ever written it. The block feature will, and when it does it must not hit
  // the wall clear-history hit, where the browser was expected to write a table
  // that is closed to it. So the write lives here from the start, with the two
  // checks the table cannot make for itself: the caller guards this person, and
  // the value is a phone number, an address or a domain.
  const BLOCKED_TYPES = new Set(["phone", "email", "domain"]);

  const mayManageSenior = async (userId: string, seniorId: string): Promise<boolean> => {
    if (!seniorId) return false;
    if (seniorId === userId) return true;
    const { data } = await getSupabaseAdmin()
      .from("profiles")
      .select("guardian_id")
      .eq("id", seniorId)
      .maybeSingle();
    return (data as { guardian_id?: string | null } | null)?.guardian_id === userId;
  };

  app.get("/api/v1/family/blocked", async (req, res) => {
    const user = await authenticateUser(req, res);
    if (!user) return;
    const seniorId = String(req.query.senior ?? user.id);
    if (!(await mayManageSenior(user.id, seniorId))) {
      return res.status(403).json({ success: false, code: "not_your_circle", message: "That account is not in your circle." });
    }
    try {
      const { data, error } = await getSupabaseAdmin()
        .from("blocked_senders")
        .select("id, senior_id, sender_value, sender_type, reason, created_at")
        .eq("senior_id", seniorId)
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw new Error(error.message);
      return res.json({ success: true, blocked: data ?? [] });
    } catch (error: any) {
      console.error("[Tersok Blocked Senders]:", error?.message || error);
      return res.status(503).json({ success: false, message: "The blocked list could not be read." });
    }
  });

  app.post("/api/v1/family/blocked", async (req, res) => {
    const user = await authenticateUser(req, res);
    if (!user) return;

    const seniorId = String(req.body?.seniorId ?? user.id);
    const senderType = String(req.body?.type ?? "phone").trim().toLowerCase();
    // A pasted link is the host that matters, and an address is case-blind.
    const senderValue = String(req.body?.value ?? "")
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, "")
      .replace(/\/.*$/, "");
    const reason = String(req.body?.reason ?? "").trim().slice(0, 200) || null;

    if (!BLOCKED_TYPES.has(senderType)) {
      return res.status(400).json({ success: false, code: "bad_type", message: "Block a phone number, an address or a domain." });
    }
    if (senderValue.length < 3 || senderValue.length > 200) {
      return res.status(400).json({ success: false, code: "bad_value", message: "That does not look like something to block." });
    }
    if (!(await mayManageSenior(user.id, seniorId))) {
      return res.status(403).json({ success: false, code: "not_your_circle", message: "That account is not in your circle." });
    }

    try {
      const { data, error } = await getSupabaseAdmin()
        .from("blocked_senders")
        .insert({ senior_id: seniorId, blocked_by: user.id, sender_value: senderValue, sender_type: senderType, reason })
        .select("id, senior_id, sender_value, sender_type, reason, created_at")
        .maybeSingle();
      if (error) throw new Error(error.message);
      return res.json({ success: true, blocked: data });
    } catch (error: any) {
      console.error("[Tersok Blocked Senders]:", error?.message || error);
      return res.status(503).json({ success: false, message: "That could not be blocked right now." });
    }
  });

  app.delete("/api/v1/family/blocked/:id", async (req, res) => {
    const user = await authenticateUser(req, res);
    if (!user) return;

    try {
      const supabase = getSupabaseAdmin();
      const { data: row } = await supabase
        .from("blocked_senders")
        .select("id, senior_id")
        .eq("id", String(req.params.id))
        .maybeSingle();
      if (!row) {
        return res.status(404).json({ success: false, code: "not_found", message: "That block is not here any more." });
      }
      if (!(await mayManageSenior(user.id, String((row as { senior_id?: string }).senior_id ?? "")))) {
        return res.status(403).json({ success: false, code: "not_your_circle", message: "That account is not in your circle." });
      }
      const { error } = await supabase.from("blocked_senders").delete().eq("id", String(req.params.id));
      if (error) throw new Error(error.message);
      return res.json({ success: true });
    } catch (error: any) {
      console.error("[Tersok Blocked Senders]:", error?.message || error);
      return res.status(503).json({ success: false, message: "That block could not be lifted right now." });
    }
  });

  app.post("/api/v1/sos", sosHandler);
  // The same act, under the family path the web and the Android app both use,
  // so there is one place a family write can come from.
  app.post("/api/v1/family/sos", sosHandler);

  // ---------------------------------------------------------------------
  // The family circle, on the server.
  //
  // profiles.guardian_id is what every family feature reads: the alert a
  // dangerous scan raises, the SOS, the list a guardian sees. Nothing in the
  // browser could write it, so no circle could ever be made. These routes are
  // that write, and they are the only way in: the person is identified by the
  // token they sent, never by the body, and the database's own rules - no
  // self-link, no taking a senior from another guardian, an invite bound to
  // its address - still decide what is allowed.
  // ---------------------------------------------------------------------
  // The template library: what the product learns, and what it refuses to keep.
  //
  // A submission leaves its shape behind and nothing else (see
  // src/lib/template/submission.ts): the seven canonical slots and a fingerprint
  // of them. No message text, no sender, no number, no account. A second
  // sighting of the same shape strengthens the campaign instead of adding a row.
  app.get("/api/v1/templates", async (req, res) => {
    const user = await authenticateUser(req, res);
    if (!user) return;
    try {
      const asUser = userScopedClient(bearerToken(req));
      const { data, error } = await asUser
        .from("template_library")
        .select("fingerprint, slots, source, category, first_seen")
        .limit(2000);
      if (error) throw error;
      return res.json({ success: true, campaigns: (data ?? []).length, templates: data ?? [] });
    } catch (error: any) {
      // The table is a migration that may not have run yet. Saying so is better
      // than an empty library that looks like an empty world.
      return res.status(503).json({ success: false, code: "library_unavailable", message: error?.message ?? "template library unavailable" });
    }
  });

  app.post("/api/v1/templates/submit", async (req, res) => {
    const user = await authenticateUser(req, res);
    if (!user) return;
    const text = String(req.body?.text ?? "");
    const category = req.body?.category ? String(req.body.category) : null;
    const row = submissionRow({ text, source: "submitted", category, at: new Date().toISOString() });
    if (!row) {
      return res.status(422).json({ success: false, code: "too_little_shape", message: "This message has too little shape to be a campaign." });
    }
    try {
      const asService = serviceClient();
      const { data: existing } = await asService
        .from("template_library")
        .select("fingerprint, seen")
        .eq("fingerprint", row.fingerprint)
        .maybeSingle();
      if (existing) {
        await asService
          .from("template_library")
          .update({ last_seen: new Date().toISOString(), seen: (existing.seen ?? 1) + 1 })
          .eq("fingerprint", row.fingerprint);
        return res.json({ success: true, strengthened: true, fingerprint: row.fingerprint });
      }
      const { error } = await asService.from("template_library").insert(row);
      if (error) throw error;
      return res.json({ success: true, strengthened: false, fingerprint: row.fingerprint });
    } catch (error: any) {
      return res.status(503).json({ success: false, code: "library_unavailable", message: error?.message ?? "template library unavailable" });
    }
  });

  app.post("/api/v1/family/link", async (req, res) => {
    const user = await authenticateUser(req, res);
    if (!user) return;

    const code = String(req.body?.code ?? "").trim();
    const seniorId = String(req.body?.seniorId ?? "").trim();
    if (!code && !seniorId) {
      return res.status(400).json({ success: false, code: "missing_target", message: "Send an invite code or the account to watch." });
    }
    if (code && seniorId) {
      return res.status(400).json({ success: false, code: "two_targets", message: "Send an invite code or an account, not both." });
    }

    try {
      const asUser = userScopedClient(bearerToken(req));

      // A code is the senior accepting a guardian's invite: the invite carries
      // the address or the phone it was written for, so a code that leaks into
      // the wrong hands is not enough to attach an account.
      if (code) {
        // Guessing is counted here as well as inside the function, because the
        // function's own counter was measured not to run in production: twelve
        // wrong codes left the bucket at one hit. This one is the server's, it
        // uses the same window table as the rest of the API, and it cannot be
        // skipped by the database's search_path.
        const hourWindow = new Date(Math.floor(Date.now() / 3600000) * 3600000).toISOString();
        const inviteBucket = `family-invite:${user.id}`;
        const attemptsSoFar = await readRateWindow(getSupabaseAdmin(), inviteBucket, hourWindow);
        if (attemptsSoFar > 10) {
          return res.status(429).json({ success: false, code: "too_many", message: "Too many tries. Wait an hour and try again." });
        }
        const countAttempt = async () => {
          try {
            await getSupabaseAdmin().rpc("rate_limit_hit", { p_bucket: inviteBucket, p_window_start: hourWindow });
          } catch (countError: any) {
            console.warn("[Tersok Invite Counter]:", countError?.message || countError);
          }
        };

        const { data, error } = await asUser.rpc("accept_family_invite", { p_token: code });
        if (error) await countAttempt();
        if (error) {
          // The database answers every way an invite can fail with one sentence,
          // on purpose: a stranger holding a guessed code must not learn from the
          // reply whether that code exists. The person who holds the code still
          // needs to know what to do about it, so the reason is read here, from
          // the invite itself, after the attempt has already been counted by the
          // function's own limiter. Nothing is decided here - the link is still
          // the database's call, and this only picks the sentence.
          const reason = await inviteFailureReason(getSupabaseAdmin(), code, String((user as any)?.email ?? "").toLowerCase());
          if (reason) {
            console.error("[Tersok Family Link]:", error.message, reason);
            return res.status(422).json({ success: false, code: reason, message: "This invite is not usable." });
          }
          throw error;
        }
        const row = (Array.isArray(data) ? data[0] : data) as { guardian_id?: string; guardian_name?: string } | null;
        // The function records the invite as accepted and returns who invited.
        // It does not write the two rows the rest of the app reads the circle
        // from, and that silence is what made an accepted invite look like an
        // empty circle: the guardian's alerts screen listed nobody, and the
        // person who joined could not see whose circle they were in. The circle
        // is a fact about two accounts, so it is written here, by the server,
        // with the guardian the function itself named.
        const guardianId = row?.guardian_id ?? null;
        if (guardianId) {
          const admin = getSupabaseAdmin();
          const { error: profileError } = await admin
            .from("profiles")
            .update({ guardian_id: guardianId })
            .eq("id", user.id);
          if (profileError) console.error("[Tersok Family Link]: guardian not written", profileError.message);
          const { data: existing } = await admin
            .from("family_members")
            .select("id")
            .eq("guardian_id", guardianId)
            .eq("senior_id", user.id)
            .maybeSingle();
          if (!existing) {
            const { error: memberError } = await admin
              .from("family_members")
              .insert({ guardian_id: guardianId, senior_id: user.id, status: "active" });
            if (memberError) console.error("[Tersok Family Link]: membership not written", memberError.message);
          }
        }
        return res.json({
          success: true,
          linked: { seniorId: user.id, guardianId, guardianName: row?.guardian_name ?? null },
        });
      }

      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(seniorId)) {
        return res.status(400).json({ success: false, code: "bad_account", message: "That is not an account id." });
      }
      // Said here as well as in the database, because this one is the person's
      // own mistake and deserves the sentence, not a failed check.
      if (seniorId === user.id) {
        return res.status(409).json({ success: false, code: "self_link", message: "An account cannot watch itself." });
      }
      const { error } = await asUser.rpc("link_senior_to_me", { p_senior_id: seniorId });
      if (error) throw error;
      return res.json({ success: true, linked: { seniorId, guardianId: user.id } });
    } catch (error: any) {
      const mapped = familyErrorCode(String(error?.message ?? error));
      console.error("[Tersok Family Link]:", error?.message || error);
      return res.status(mapped.status).json({ success: false, code: mapped.code, message: mapped.code === "invalid_invite" ? "This invite is not usable." : String(error?.message ?? "The link did not go through.") });
    }
  });

  // Everything this account may see, read from one place so the web and the
  // Android app cannot tell two stories: the people it watches with their
  // latest alerts, and the guardian watching it.
  // The scam radar: what a person reviewed, and nothing else.
  //
  // radar_candidates holds what the collector found on public sources, and the
  // schema itself refuses to mark a row approved without a reviewer and a date.
  // This route reads only the rows that passed that gate, so the screen can
  // never show an unreviewed feed item as advice.
  app.get("/api/v1/radar", async (req, res) => {
    const user = await authenticateUser(req, res);
    if (!user) return;
    try {
      const supabase = getSupabaseAdmin();
      const { data, error } = await supabase
        .from("radar_candidates")
        .select("id, title, summary, warning_signs, what_to_do, scam_type, source_name, source_url, source_published_at, reviewed_at")
        .in("status", ["approved", "published"])
        .order("source_published_at", { ascending: false, nullsFirst: false })
        .limit(50);
      if (error) throw new Error(error.message);
      return res.json({ success: true, entries: data ?? [] });
    } catch (error: any) {
      console.error("[Tersok Radar]:", error?.message || error);
      return res.status(500).json({ success: false, message: "The radar could not be read right now." });
    }
  });

  app.get("/api/v1/family/alerts", async (req, res) => {
    const user = await authenticateUser(req, res);
    if (!user) return;

    try {
      const supabase = getSupabaseAdmin();
      const { data: seniors, error: seniorsError } = await supabase
        .from("profiles")
        .select("id, full_name")
        .eq("guardian_id", user.id);
      if (seniorsError) throw new Error(seniorsError.message);

      const circle = await Promise.all(
        ((seniors ?? []) as { id: string; full_name: string | null }[]).map(async (row) => {
          const { data: alerts } = await supabase
            .from("family_alerts")
            .select("id, alert_type, message, verdict, risk_level, is_read, created_at, location_at, location_lat, location_lng")
            .eq("senior_id", row.id)
            .order("created_at", { ascending: false })
            .limit(10);
          return { id: row.id, name: row.full_name, alerts: alerts ?? [] };
        }),
      );

      const { data: me } = await supabase
        .from("profiles")
        .select("guardian_id, share_level")
        .eq("id", user.id)
        .maybeSingle();
      const guardianId = (me as { guardian_id?: string | null } | null)?.guardian_id ?? null;

      let guardian: { id: string; name: string | null } | null = null;
      let myAlerts: unknown[] = [];
      if (guardianId) {
        const { data: guardianRow } = await supabase
          .from("profiles")
          .select("id, full_name")
          .eq("id", guardianId)
          .maybeSingle();
        guardian = guardianRow ? { id: (guardianRow as any).id, name: (guardianRow as any).full_name } : null;
        const { data: alerts } = await supabase
          .from("family_alerts")
          .select("id, alert_type, message, verdict, risk_level, is_read, created_at, location_at, location_lat, location_lng")
          .eq("senior_id", user.id)
          .order("created_at", { ascending: false })
          .limit(10);
        myAlerts = alerts ?? [];
      }

      // The badge on the tab reads this instead of counting the rows itself:
      // one request, one answer, and the same number on both platforms.
      const unreadInCircle = circle.reduce(
        (total, row) => total + row.alerts.filter((alert: any) => alert.is_read === false).length,
        0,
      );
      const unreadMine = (myAlerts as any[]).filter((alert) => alert.is_read === false).length;

      return res.json({
        success: true,
        circle,
        unread: { guardian: unreadInCircle, senior: unreadMine },
        me: { guardianId, guardianName: guardian?.name ?? null, shareLevel: (me as any)?.share_level ?? null, alerts: myAlerts },
      });
    } catch (error: any) {
      console.error("[Tersok Family Alerts]:", error?.message || error);
      return res.status(503).json({ success: false, code: "family_failed", message: "The family list could not be read." });
    }
  });

  // Marking an alert read.
  //
  // The screen used to update the row itself, and an update is the same grant
  // problem as an insert: the table is closed to the browser, so "mark as read"
  // answered permission denied and the badge never cleared. The row a person
  // may touch is the row about them or the row about someone they guard, and
  // that is the filter here, taken from the token.
  app.post("/api/v1/family/alerts/read", async (req, res) => {
    const user = await authenticateUser(req, res);
    if (!user) return;

    const id = String(req.body?.id ?? "").trim();
    const all = req.body?.all === true;
    if (!id && !all) {
      return res.status(400).json({ success: false, code: "missing_target", message: "Send an alert id, or all." });
    }
    if (id && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
      return res.status(400).json({ success: false, code: "bad_alert", message: "That is not an alert id." });
    }

    try {
      const supabase = getSupabaseAdmin();
      const mine = `senior_id.eq.${user.id},guardian_id.eq.${user.id}`;
      if (all) {
        const { data, error } = await supabase
          .from("family_alerts")
          .update({ is_read: true })
          .eq("is_read", false)
          .or(mine)
          .select("id");
        if (error) throw new Error(error.message);
        return res.json({ success: true, all: true, marked: (data ?? []).length });
      }
      const { data, error } = await supabase
        .from("family_alerts")
        .update({ is_read: true })
        .eq("id", id)
        .or(mine)
        .select("id");
      if (error) throw new Error(error.message);
      if (!data || data.length === 0) {
        return res.status(404).json({ success: false, code: "not_found", message: "That alert is not yours to mark." });
      }
      return res.json({ success: true, id });
    } catch (error: any) {
      console.error("[Tersok Family Read]:", error?.message || error);
      return res.status(503).json({ success: false, code: "family_failed", message: "The alert could not be marked." });
    }
  });

  // The onboarding's profile step writes the name and the optional phone.
  // Through the server for the same reason "last seen" is: the browser's own
  // update to profiles is refused, so a form that saved from the page would
  // have said it saved and written nothing. The row is the caller's own, taken
  // from the token, and nothing else about the row is touched.
  app.post("/api/v1/profile", async (req, res) => {
    const user = await authenticateUser(req, res);
    if (!user) return;
    const fullName = String(req.body?.fullName ?? "").trim().slice(0, 80);
    const phone = String(req.body?.phone ?? "").trim().slice(0, 24);
    // Agreeing to the terms is a fact about the account, so it is written by the
    // server. The browser cannot write it: authenticated holds no table-level
    // update on profiles, only the full_name column, and a write from the client
    // fails without saying so.
    const acceptTerms = req.body?.acceptTerms === true;
    if (!fullName && !acceptTerms) {
      return res.status(400).json({ success: false, code: "name_required", message: "A name is required." });
    }
    if (fullName && phone && !/^\+?[0-9\s().-]{6,24}$/.test(phone)) {
      return res.status(400).json({ success: false, code: "phone_invalid", message: "That phone number is not readable." });
    }
    try {
      const supabase = getSupabaseAdmin();
      const patch: Record<string, unknown> = {};
      if (fullName) {
        patch.full_name = fullName;
        patch.phone = phone || null;
      }
      if (acceptTerms) {
        // The first acceptance is the one that counts. A second tap, or the same
        // person on another device, does not move the date.
        const { data: current } = await supabase
          .from("profiles")
          .select("terms_accepted_at")
          .eq("id", user.id)
          .maybeSingle();
        const already = (current as { terms_accepted_at?: string | null } | null)?.terms_accepted_at ?? null;
        if (!already) patch.terms_accepted_at = new Date().toISOString();
      }
      if (Object.keys(patch).length) {
        const { error } = await supabase.from("profiles").update(patch).eq("id", user.id);
        if (error) throw new Error(error.message);
      }
      const { data: row } = await supabase
        .from("profiles")
        .select("full_name, phone, terms_accepted_at")
        .eq("id", user.id)
        .maybeSingle();
      const saved = (row ?? {}) as { full_name?: string | null; phone?: string | null; terms_accepted_at?: string | null };
      return res.json({
        success: true,
        fullName: saved.full_name ?? (fullName || null),
        phone: saved.phone ?? (phone || null),
        termsAcceptedAt: saved.terms_accepted_at ?? null,
      });
    } catch (error: any) {
      console.error("[Tersok Profile]:", error?.message || error);
      return res.status(503).json({ success: false, code: "profile_failed", message: "The profile did not save." });
    }
  });

  // "Last seen" is written here because the browser cannot write it: an update
  // to profiles is refused (403, measured 23 Dec 2026), so the circle's "online
  // now" never moved. The row is the caller's own, taken from the token.
  app.post("/api/v1/family/seen", async (req, res) => {
    const user = await authenticateUser(req, res);
    if (!user) return;
    try {
      const { error } = await getSupabaseAdmin()
        .from("profiles")
        .update({ last_seen: new Date().toISOString() })
        .eq("id", user.id);
      if (error) throw new Error(error.message);
      return res.json({ success: true });
    } catch (error: any) {
      console.error("[Tersok Family Seen]:", error?.message || error);
      return res.status(503).json({ success: false, code: "family_failed", message: "The heartbeat did not land." });
    }
  });

  // Where an SOS was is kept for a day, and no longer. A location is the most
  // sensitive thing this app ever holds, and holding it past the emergency is
  // holding it for no reason.
  app.all("/api/v1/internal/purge-sos-locations", async (req, res) => {
    const secret = (process.env.CRON_SECRET ?? process.env.INGEST_SECRET)?.trim();
    const presented = String(req.headers.authorization ?? "");
    if (!secret || !secretsMatch(presented, `Bearer ${secret}`)) {
      return res.status(401).json({ success: false, message: "Not authorized." });
    }
    try {
      const supabase = getSupabaseAdmin();
      const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const { error } = await supabase
        .from("family_alerts")
        .update({ location_lat: null, location_lng: null, location_accuracy: null, location_at: null })
        .lt("location_at", cutoff);
      if (error) throw new Error(error.message);
      return res.json({ success: true, cleared: true });
    } catch (error: any) {
      console.error("[Tersok SOS Purge]:", error?.message || error);
      return res.status(503).json({ success: false, message: "The purge did not run." });
    }
  });

  // The one place a person can reach the operator. The message is stored, not
  // mailed: this deployment has no mail provider, and a form that says "sent"
  // while nothing arrives is worse than no form. The row is the delivery - the
  // owner reads it in the dashboard - and the screen says it arrived, which is
  // true.
  //
  // The page it is written from is public: a person reads the terms before
  // making an account, and has to be able to write from there. So no token at
  // all is a signed-out visitor - who has no address on file and is asked for
  // one - while a token that is present and invalid is still refused, because a
  // stale session should re-authenticate rather than post as nobody.
  app.post("/api/v1/contact", async (req, res) => {
    let user: any = null;
    if (req.headers.authorization) {
      user = await authenticateUser(req, res);
      if (!user) return;
    }

    const check = checkContactMessage({
      subject: req.body?.subject,
      body: req.body?.body,
      email: req.body?.email,
      requireEmail: !user,
    });
    if (!check.ok) {
      const message =
        check.reason === 'empty_subject'
          ? "A subject is required."
          : check.reason === 'empty_body'
            ? "A message is required."
            : check.reason === 'email_required' || check.reason === 'invalid_email'
              ? "An email address a reply can reach is required."
              : "That message is longer than the form accepts.";
      return res.status(400).json({ success: false, code: check.reason, message });
    }

    // One account - or one address, for a visitor who has no account - files a
    // few messages an hour: the table is the operator's inbox, not a scratch
    // pad. A signed-out sender has no id to count, so the window is keyed by the
    // address the edge saw, never by anything the caller wrote in a header.
    const bucket = user ? `contact:${user.id}` : `contact-ip:${clientIp(req)}`;
    try {
      const windowStart = new Date(Math.floor(Date.now() / 3600000) * 3600000).toISOString();
      const { data } = await getSupabaseAdmin().rpc("rate_limit_hit", {
        p_bucket: bucket,
        p_window_start: windowStart,
      });
      if (typeof data === "number" && data > CONTACT_PER_HOUR) {
        return res.status(429).json({ success: false, code: "too_many", message: "That is a lot of messages in one hour. Try again later." });
      }
    } catch (limitError: any) {
      console.error("[Tersok Contact Limit]:", limitError?.message || limitError);
    }

    try {
      const supabase = getSupabaseAdmin();
      const { error } = await supabase.from("contact_messages").insert({
        user_id: user?.id ?? null,
        from_email: user?.email ? String(user.email) : check.email ?? null,
        subject: check.subject,
        body: check.body,
      });
      if (error) throw new Error(error.message);
      return res.json({ success: true });
    } catch (error: any) {
      console.error("[Tersok Contact]:", error?.message || error);
      return res.status(503).json({ success: false, message: "The message could not be saved. Try again in a moment." });
    }
  });

  // What the owner reads. The same allowlist as the rest of the owner surface:
  // the messages carry what a person chose to write, so they are not public.
  app.get("/api/v1/owner/contact", async (req, res) => {
    const user = await authenticateUser(req, res);
    if (!user) return;

    const allowlist = (process.env.OWNER_EMAILS ?? "")
      .split(",")
      .map((value) => value.trim().toLowerCase())
      .filter(Boolean);
    const email = String(user.email ?? "").toLowerCase();
    if (allowlist.length === 0 || !allowlist.includes(email)) {
      return res.status(403).json({ success: false, message: "Not available for this account." });
    }

    try {
      const supabase = getSupabaseAdmin();
      const { data, error } = await supabase
        .from("contact_messages")
        .select("id, from_email, subject, body, status, created_at")
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw new Error(error.message);
      const messages = (data ?? []).map((row: any) => ({
        id: String(row.id),
        from: row.from_email ? String(row.from_email) : null,
        subject: String(row.subject ?? ""),
        body: String(row.body ?? ""),
        status: String(row.status ?? "new"),
        at: String(row.created_at ?? ""),
      }));
      return res.json({ success: true, messages });
    } catch (error: any) {
      console.error("[Tersok Owner Contact]:", error?.message || error);
      return res.status(503).json({ success: false, message: "The messages are not available right now." });
    }
  });

  // The report the owner reads: every row where the person said the verdict was
  // wrong, with the card they were looking at. Owner only, because these rows
  // carry the message text.
  app.get("/api/v1/learning/disagreements", async (req, res) => {
    const user = await authenticateUser(req, res);
    if (!user) return;

    const allowlist = (process.env.OWNER_EMAILS ?? "")
      .split(",")
      .map((value) => value.trim().toLowerCase())
      .filter(Boolean);
    const email = String(user.email ?? "").toLowerCase();
    if (allowlist.length === 0 || !allowlist.includes(email)) {
      return res.status(403).json({ success: false, message: "Not available for this account." });
    }

    try {
      const supabase = getSupabaseAdmin();
      const { data, error } = await supabase
        .from("learning_feedback")
        .select("message_text, product_verdict, corrected_verdict, reason, note, risk_score, signals, language, model, created_at")
        .eq("agreed", false)
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw new Error(error.message);
      return res.json({ success: true, rows: data ?? [] });
    } catch (error: any) {
      console.error("[Tersok Learning Disagreements]:", error?.message || error);
      return res.status(503).json({ success: false, message: "The report is not available right now." });
    }
  });

  // The export: one file, the rows as they are, for counting and for prompt
  // examples later. Owner only, and the file carries no subject_key.
  app.get("/api/v1/learning/export", async (req, res) => {
    const user = await authenticateUser(req, res);
    if (!user) return;

    const allowlist = (process.env.OWNER_EMAILS ?? "")
      .split(",")
      .map((value) => value.trim().toLowerCase())
      .filter(Boolean);
    const email = String(user.email ?? "").toLowerCase();
    if (allowlist.length === 0 || !allowlist.includes(email)) {
      return res.status(403).json({ success: false, message: "Not available for this account." });
    }

    try {
      const supabase = getSupabaseAdmin();
      const { data, error } = await supabase
        .from("learning_feedback")
        .select("message_text, product_verdict, agreed, corrected_verdict, note, language, model, created_at")
        .order("created_at", { ascending: true })
        .limit(50000);
      if (error) throw new Error(error.message);

      const lines = (data ?? []).map((row: Record<string, unknown>) => toJsonLine(row));
      res.setHeader("Content-Type", "application/x-ndjson; charset=utf-8");
      res.setHeader("Content-Disposition", 'attachment; filename="sussbury-feedback.jsonl"');
      return res.send(lines.join("\n") + (lines.length ? "\n" : ""));
    } catch (error: any) {
      console.error("[Tersok Learning Export]:", error?.message || error);
      return res.status(503).json({ success: false, message: "The export could not be built right now." });
    }
  });

  // Clearing history: the person's own rows, deleted by the server.
  //
  // The client used to delete them itself, and that stopped working the day the
  // hardening migration took the DELETE grant off scan_history: the button
  // answered with an error and removed nothing. The delete belongs here for the
  // same reason the rest of the write path does: the table stays closed to the
  // browser, and the removal leaves an audit row that says it happened.
  app.post("/api/v1/history/clear", async (req, res) => {
    const user = await authenticateUser(req, res);
    if (!user) return;

    try {
      const supabase = getSupabaseAdmin();
      const { error, count } = await supabase
        .from("scan_history")
        .delete({ count: "exact" })
        .eq("user_id", user.id);
      if (error) throw new Error(error.message);

      // scan_evidence follows through its cascade; nothing else points at a
      // scan row.
      try {
        const ip = clientIp(req);
        await supabase.from("audit_logs").insert({
          user_id: user.id,
          action: "history.clear",
          resource: "scan_history",
          resource_id: null,
          // inet refuses a word, and the header is not always there.
          ip_address: /^[0-9a-fA-F:.]{3,45}$/.test(ip) ? ip : null,
          user_agent: String(req.headers["user-agent"] ?? "").slice(0, 300) || null,
          success: true,
        });
      } catch (auditError: any) {
        // The rows are gone. A missing audit row must not turn a success into an
        // error the person sees.
        console.error("[Tersok History] the clear could not be recorded:", auditError?.message || auditError);
      }

      return res.json({ success: true, deleted: count ?? null });
    } catch (error: any) {
      console.error("[Tersok History]:", error?.message || error);
      return res.status(503).json({ success: false, message: "The checks could not be cleared right now." });
    }
  });

  app.post("/api/v1/account/delete", async (req, res) => {
    const user = await authenticateUser(req, res);
    if (!user) return;

    // Two salts find the rows that carry no id of their own: the reports this
    // person filed, and the messages they chose to share. A salt this deployment
    // never set is passed on empty, and the deletion skips only that step: no
    // row can be keyed to a salt that never existed, because both write paths
    // refuse without one. The delete always runs, and it still says exactly
    // which step failed if one does.
    const moneyPepper = (process.env.MONEY_REPORT_PEPPER ?? "").trim();
    const feedbackPepper = (process.env.FEEDBACK_PEPPER ?? "").trim();

    const result = await deleteAccountData(getSupabaseAdmin() as any, {
      userId: user.id,
      moneyPepper,
      feedbackPepper,
    });

    if (!result.ok) {
      // The screen must not claim the account is gone when it is not. The
      // account still exists; a retry finishes what is left, because every step
      // above is safe to run twice.
      return res.status(500).json({
        success: false,
        code: "incomplete",
        failed: result.failed,
        message: `Your account was not deleted. We could not remove: ${result.failed}. Some of it may already be gone, and a retry finishes the rest.`,
      });
    }

    return res.json({ success: true });
  });

  /**
   * Monthly re-verification of brand domain ownership. A domain can change hands,
   * and a stale ownership record is worse than none: it would let a domain we once
   * proved keep passing as the brand's own after someone else bought it.
   */
  app.all("/api/v1/internal/verify-brands", async (req, res) => {
    const secret = (process.env.CRON_SECRET ?? process.env.INGEST_SECRET)?.trim();
    const presented = String(req.headers.authorization ?? "");
    if (!secret || !secretsMatch(presented, `Bearer ${secret}`)) {
      return res.status(401).json({ success: false, message: "Not authorized." });
    }
    try {
      const rows = await verifyBrandDomains();
      const proven = rows.filter((row) => row.proof !== "unproven");
      const lost = regressions(rows);
      if (lost.length > 0) {
        await getSupabaseAdmin().from("feed_alerts").insert({
          source: "brand-domains",
          message: `Ownership could not be proven for ${lost.length} domain(s) that were proven last month: ${lost.slice(0, 20).join(", ")}`,
          acknowledged: false,
        });
      }
      return res.json({
        success: true,
        proven: proven.length,
        unproven: rows.length - proven.length,
        regressions: lost,
        certificateProven: proven.filter((row) => row.proof.startsWith("certificate")).map((row) => `${row.domain}=${row.proof.slice(12)}`),
      });
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error?.message || "verification failed" });
    }
  });

  return app;
}
