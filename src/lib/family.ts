// The relationship graph, for hosts.
//
// A scam operation does not register one domain; it registers a scheme and mints
// an address per target under it. CERT Polska's current pull holds whole sets of
// that shape - dozens of subdomains under one registration, each a different
// random string - and each of those addresses is one campaign, by construction.
// That is the fact this module reads: it does not guess that two names look
// alike, it asks the feeds which hosts share a registration.
//
// Two rules keep it from becoming noise:
//
//   1. A parent on SHARED_HOSTING is not a campaign. Every S3 bucket on earth
//      shares amazonaws.com, and calling that a network would be a lie with a
//      big number attached.
//   2. A family needs at least one other host named by the same feed. One
//      listing is not a family, and our own inference is never a member.
//
// The family is evidence about company a host keeps. It is not a verdict and it
// never blocks: block-decision.ts does not accept it as conclusive evidence.

import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * The registrations that host other people's sites, and why each is here.
 *
 * This list is the part that decides whether a family is real. Every entry is a
 * provider where two names under the same parent are two unrelated customers,
 * not one operation. Adding a name is cheap; leaving one out is not, so a parent
 * that turns out to host unrelated businesses belongs here with its reason.
 */
export const SHARED_HOSTING: Array<{ suffix: string; why: string }> = [
  { suffix: 'amazonaws.com', why: 'S3 and EC2: every bucket and instance is a separate customer' },
  { suffix: 'cloudfront.net', why: 'CloudFront distributions, one per customer' },
  { suffix: 'vercel.app', why: 'preview and production deployments, one per project' },
  { suffix: 'netlify.app', why: 'one site per deploy, free tier open to anyone' },
  { suffix: 'pages.dev', why: 'Cloudflare Pages, one project per customer' },
  { suffix: 'workers.dev', why: 'Cloudflare Workers, one worker per customer' },
  { suffix: 'github.io', why: 'one site per GitHub account' },
  { suffix: 'gitlab.io', why: 'one site per GitLab account' },
  { suffix: 'web.app', why: 'Firebase hosting, one project per customer' },
  { suffix: 'firebaseapp.com', why: 'Firebase hosting, one project per customer' },
  { suffix: 'azurewebsites.net', why: 'Azure app service, one app per customer' },
  { suffix: 'herokuapp.com', why: 'one app per Heroku account' },
  { suffix: 'onrender.com', why: 'one service per Render account' },
  { suffix: 'fly.dev', why: 'one app per Fly account' },
  { suffix: 'glitch.me', why: 'one project per Glitch account' },
  { suffix: 'repl.co', why: 'one repl per account' },
  { suffix: 'blogspot.com', why: 'one blog per author' },
  { suffix: 'wordpress.com', why: 'one blog per author' },
  { suffix: 'weebly.com', why: 'one site per customer' },
  { suffix: 'wixsite.com', why: 'one site per customer' },
  { suffix: 'godaddysites.com', why: 'one site per customer' },
  { suffix: 'square.site', why: 'one store per customer' },
  { suffix: 'myshopify.com', why: 'one store per merchant' },
  { suffix: 'duckdns.org', why: 'free dynamic DNS, one name per user' },
  { suffix: 'ngrok.io', why: 'one tunnel per user' },
  { suffix: 'ngrok-free.app', why: 'one tunnel per user' },
  { suffix: '000webhostapp.com', why: 'free hosting, one site per customer' },
  { suffix: 'r2.dev', why: 'one bucket per customer' },
  { suffix: 'trycloudflare.com', why: 'one quick tunnel per user' },
];

const SHARED = new Set(SHARED_HOSTING.map((row) => row.suffix));

/** The registration a host sits under: the last two labels. */
export function registrableParent(host: string): string | null {
  const clean = host.trim().toLowerCase().replace(/^https?:\/\//, '').split('/')[0].replace(/\.$/, '');
  if (!clean || !/^[a-z0-9.-]+$/.test(clean)) return null;
  const labels = clean.split('.').filter(Boolean);
  if (labels.length < 2) return null;
  return labels.slice(-2).join('.');
}

export function isSharedHosting(parent: string | null): boolean {
  if (!parent) return false;
  return SHARED.has(parent.toLowerCase());
}

export interface HostFamily {
  /** The registration the hosts share, e.g. p9bckp.sbs. */
  parent: string;
  /** The feed that names them, e.g. cert_polska. */
  source: string;
  /** How many distinct hosts that feed lists under this parent, this one included when it is listed. */
  size: number;
  /** Up to three of the other listed hosts, for the sentence. */
  others: string[];
}

/**
 * The family a host belongs to, read from the feeds and nothing else.
 *
 * Returns null when the parent is shared hosting, when no feed lists another
 * host under it, or when the lookup fails: an unanswered question is not a
 * family.
 */
export async function findHostFamily(
  supabase: SupabaseClient,
  host: string,
): Promise<HostFamily | null> {
  const parent = registrableParent(host);
  if (!parent || isSharedHosting(parent)) return null;
  // The parent goes into a LIKE pattern, so a name carrying a wildcard is not a
  // name this function will search for.
  if (parent.includes('%') || parent.includes('_')) return null;

  try {
    const { data, error } = await supabase
      .from('threat_entries')
      .select('source, entry')
      .like('entry', `%.${parent}`)
      .limit(400);
    if (error) throw new Error(error.message);

    const self = host.trim().toLowerCase().replace(/^https?:\/\//, '').split('/')[0];
    const bySource = new Map<string, Set<string>>();
    for (const row of (data ?? []) as Array<{ source?: string; entry?: string }>) {
      const entry = String(row.entry ?? '').toLowerCase().trim();
      const source = String(row.source ?? '').trim();
      if (!entry || !source) continue;
      // Only names that really sit under this parent: a like of %.parent also
      // matches notparent.
      if (registrableParent(entry) !== parent) continue;
      const set = bySource.get(source) ?? new Set<string>();
      set.add(entry);
      bySource.set(source, set);
    }

    let best: { source: string; hosts: Set<string> } | null = null;
    for (const [source, hosts] of bySource) {
      if (!best || hosts.size > best.hosts.size) best = { source, hosts };
    }
    if (!best) return null;

    const listed = [...best.hosts].sort();
    const others = listed.filter((entry) => entry !== self).slice(0, 3);
    if (others.length === 0) return null;

    // The page above is capped, so it counts a sample and not the family. The
    // size a person is told is the feed's own count for this registration, and
    // when that count cannot be read the family is not reported at all: "one of
    // 400" when the truth is 4,000 is a wrong number in a sentence about them.
    const { count, error: countError } = await supabase
      .from('threat_entries')
      .select('entry', { count: 'exact', head: true })
      .eq('source', best.source)
      .like('entry', `%.${parent}`);
    if (countError) throw new Error(countError.message);
    if (typeof count !== 'number' || count < 2) return null;

    return { parent, source: best.source, size: count, others };
  } catch (error: any) {
    console.warn('[Sussbury Family Error]:', error?.message || error);
    return null;
  }
}
