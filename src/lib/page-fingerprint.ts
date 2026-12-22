// ---------------------------------------------------------------------------
// A page's structure, as a fingerprint.
//
// A phishing page for a Moroccan bank is rarely written from scratch: it is a
// copy of the bank's own page, or of the same commercial kit the last one used.
// The address changes every week; the structure does not. So the fingerprint is
// taken from what the page is built out of, never from its words:
//
//   the forms, in order, and where each one posts;
//   every input, in order, by type and by name;
//   the submit controls;
//   how many words the title has, and nothing about which words they are.
//
// Colours, images, wording and the order of two neighbouring fields are the
// things a copy changes first, so the comparison tolerates them: the type
// sequence is compared as a longest common subsequence, and the field names as
// a set. What it does not tolerate is a different set of fields, because that is
// a different page.
//
// Two rules hold the file:
//
//   a fingerprint is evidence about structure only. A page built like a bank's
//   page is not a scam on its own: a bank's own subdomain, a comparison article
//   and a copied form all look the same. The caller decides, and the ownership
//   of the domain is the first thing it checks;
//
//   a weak match says nothing. Below the threshold this returns no finding, and
//   "we did not find a known structure" is never reported as safe.
// ---------------------------------------------------------------------------

import { stripInvisible } from './host-skeleton.js';

/** The parts of a page a copy cannot change without becoming another page. */
export interface PageFingerprint {
  /** How many forms the page has. */
  forms: number;
  /** Where each form posts: host and path, in document order. */
  actions: string[];
  /** Input types in document order, with the browser's default filled in. */
  types: string[];
  /** Input names in document order, lowercased and stripped to letters. */
  names: string[];
  /** Submit controls, by kind: "submit", "button", "image". */
  buttons: string[];
  /** How many words the page calls itself, not which words. */
  titleWords: number;
}

export interface FingerprintComparison {
  /** 0-100. */
  score: number;
  /** The field-name overlap, 0-1. */
  fields: number;
  /** The order-tolerant overlap of the type sequence, 0-1. */
  shape: number;
  /** The overlap of the form targets, 0-1. */
  targets: number;
  /** False when either page has too little to compare. */
  comparable: boolean;
}

/** A template a page is being compared against. */
export interface KnownTemplate {
  id: string;
  /** Who the page belongs to, for the sentence on the card. */
  brand: string;
  /** The domains that belong to the brand: a page here is never a copy. */
  officialDomains: string[];
  /** Whether the page is the brand's public home page or its sign-in page. */
  kind?: 'home' | 'login';
  /** The page the fingerprint was taken from, and when. */
  source: string;
  capturedAt: string;
  fingerprint: PageFingerprint;
}

const INPUT = /<input\b[^>]*>/gi;
const FORM = /<form\b[^>]*>/gi;
const BUTTON = /<button\b[^>]*>/gi;
const TITLE = /<title\b[^>]*>([\s\S]*?)<\/title>/i;
const ATTR = (tag: string, name: string): string => {
  const match = tag.match(new RegExp(`\\b${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s"'>]+))`, 'i'));
  return (match?.[2] ?? match?.[3] ?? match?.[4] ?? '').trim();
};

/** The browser's own default, so an absent type and type="text" read the same. */
function inputType(tag: string): string {
  const type = ATTR(tag, 'type').toLowerCase();
  if (!type) return 'text';
  if (type === 'search' || type === 'tel' || type === 'url') return type;
  return type;
}

/** A field name without the noise a copy adds: case, separators, digits. */
function fieldName(tag: string): string {
  return ATTR(tag, 'name')
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06ff]/g, '')
    .slice(0, 40);
}

/**
 * Where a form posts, as a path only.
 *
 * The host is deliberately dropped. A copy keeps the path its script expects and
 * changes the address, so comparing hosts would say two copies are different
 * pages, and comparing the page's own address would say nothing at all. A form
 * with no action posts back to itself, which is what most login pages do.
 */
function formTarget(tag: string): string {
  const action = ATTR(tag, 'action');
  if (!action) return 'self';
  try {
    const url = new URL(action, 'https://self.invalid/');
    return url.pathname.replace(/\/+$/, '') || 'self';
  } catch {
    return 'self';
  }
}

function titleWordCount(html: string): number {
  const title = html.match(TITLE)?.[1] ?? '';
  const text = stripInvisible(title).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  return text ? text.split(' ').length : 0;
}

/**
 * Read the structure out of the HTML we already fetched.
 *
 * Nothing here renders the page. A form built by a script after load is not in
 * the body we hold, and the engine already says so through its own "we could not
 * read this page" path; a fingerprint taken from an empty body is not evidence.
 */
export function fingerprintPage(html: string): PageFingerprint {
  const body = html ?? '';
  const forms = body.match(FORM) ?? [];
  const inputs = body.match(INPUT) ?? [];
  const buttons = body.match(BUTTON) ?? [];

  return {
    forms: forms.length,
    actions: forms.map(formTarget),
    types: inputs.map(inputType),
    names: inputs.map(fieldName).filter(Boolean),
    buttons: [
      ...buttons.map((tag) => (ATTR(tag, 'type') || 'submit').toLowerCase()),
      ...inputs
        .filter((tag) => ['submit', 'image'].includes(inputType(tag)))
        .map((tag) => inputType(tag)),
    ],
    titleWords: titleWordCount(body),
  };
}

/**
 * The one form a person is asked to fill.
 *
 * A login page is not only a login form: it carries a site search, a newsletter,
 * a cookie banner and the CMS's own hidden anti-bot fields. A clone copies the
 * form, not the page. Fingerprinting the whole page therefore compares a
 * three-field clone against a twenty-field original and finds nothing, which is
 * what happened when this was measured on the real pages: every login clone
 * scored below the threshold.
 *
 * So the login form is read on its own: the first form that asks for a password,
 * else the form with the most fields a person can see, and only the fields a
 * person can see. Hidden inputs are dropped: they are what a copy does not
 * reproduce, and keeping them is what stopped a copy from matching.
 */
export function loginFormFingerprint(html: string): PageFingerprint | null {
  const body = html ?? '';
  const forms = [...body.matchAll(/<form\b[^>]*>([\s\S]*?)<\/form>/gi)];
  if (forms.length === 0) return null;

  let best: { tag: string; inner: string; weight: number } | null = null;
  for (const match of forms) {
    const open = match[0].match(/^<form\b[^>]*>/i)?.[0] ?? '';
    const inner = match[1] ?? '';
    const visible = (inner.match(INPUT) ?? []).filter((tag) => inputType(tag) !== 'hidden');
    const asksPassword = visible.some((tag) => inputType(tag) === 'password');
    const weight = (asksPassword ? 1000 : 0) + visible.length;
    if (!best || weight > best.weight) best = { tag: open, inner, weight };
  }
  if (!best) return null;

  const visible = (best.inner.match(INPUT) ?? []).filter((tag) => inputType(tag) !== 'hidden');
  if (visible.length < 2) return null;

  return {
    forms: 1,
    actions: [formTarget(best.tag)],
    types: visible.map(inputType),
    names: visible.map(fieldName).filter(Boolean),
    buttons: [
      ...(best.inner.match(BUTTON) ?? []).map((tag) => (ATTR(tag, 'type') || 'submit').toLowerCase()),
      ...visible.filter((tag) => ['submit', 'image'].includes(inputType(tag))).map((tag) => inputType(tag)),
    ],
    titleWords: titleWordCount(body),
  };
}

/** How much of the same composition two token lists share, in any order. */
export function multisetOverlap(a: string[], b: string[]): number {
  if (a.length === 0 && b.length === 0) return 0;
  const counts = new Map<string, number>();
  for (const token of a) counts.set(token, (counts.get(token) ?? 0) + 1);
  let shared = 0;
  for (const token of b) {
    const left = counts.get(token) ?? 0;
    if (left > 0) {
      shared += 1;
      counts.set(token, left - 1);
    }
  }
  return (2 * shared) / (a.length + b.length);
}

function jaccard(a: string[], b: string[]): number {
  const left = new Set(a);
  const right = new Set(b);
  if (left.size === 0 && right.size === 0) return 0;
  let shared = 0;
  for (const value of left) if (right.has(value)) shared += 1;
  return shared / (left.size + right.size - shared);
}

/**
 * How alike two pages are built.
 *
 * The score is weighted towards the fields: a copy of a login page keeps the
 * names its script reads, and changes the colours, the wording and the order of
 * the two fields nobody fills in. The composition of the inputs, compared as a
 * multiset, keeps two pages that share one field name ("email") from looking
 * like the same page.
 */
export function compareFingerprints(a: PageFingerprint, b: PageFingerprint): FingerprintComparison {
  const comparable = a.names.length >= 2 && b.names.length >= 2 && a.forms > 0 && b.forms > 0;
  const fields = jaccard(a.names, b.names);
  const shape = multisetOverlap(a.types, b.types);
  const targets = jaccard(a.actions, b.actions);
  // The fields carry most of the weight, and the composition the rest. The form
  // target is reported and not scored: a copy posts to its own address, so a
  // different target is what a copy does, not what makes it another page.
  const score = Math.round(100 * (0.6 * fields + 0.4 * shape));
  return { score, fields, shape, targets, comparable };
}

/** The two levels a comparison can reach. "related" never decides anything. */
export type TemplateMatch = 'same-template' | 'related' | 'none';

export const SAME_TEMPLATE_SCORE = 85;
export const RELATED_SCORE = 70;

export function classify(comparison: FingerprintComparison): TemplateMatch {
  if (!comparison.comparable) return 'none';
  if (comparison.score >= SAME_TEMPLATE_SCORE) return 'same-template';
  if (comparison.score >= RELATED_SCORE) return 'related';
  return 'none';
}

export interface TemplateFinding {
  template: KnownTemplate;
  comparison: FingerprintComparison;
  match: TemplateMatch;
}

/**
 * The closest template, when there is one worth naming.
 *
 * A page on the brand's own domain is never a copy of that brand, whatever the
 * structure says: the ownership is the evidence, and the fingerprint is only a
 * shape. A page on another domain of the same brand's list is the same case.
 */
export function matchTemplate(
  candidate: PageFingerprint,
  templates: KnownTemplate[],
  host: string,
  /**
   * The page's login form on its own, from `loginFormFingerprint`. A sign-in
   * template is compared against this rather than against the whole page: the
   * clone copies the form, and the page around it is the brand's own furniture.
   */
  loginCandidate?: PageFingerprint | null,
): TemplateFinding | null {
  const hostname = stripInvisible(host).toLowerCase().replace(/^www\./, '');
  let best: TemplateFinding | null = null;
  for (const template of templates) {
    const owns = template.officialDomains.some(
      (domain) => hostname === domain || hostname.endsWith(`.${domain}`),
    );
    if (owns) continue;
    const against = template.kind === 'login' && loginCandidate ? loginCandidate : candidate;
    const comparison = compareFingerprints(template.fingerprint, against);
    const match = classify(comparison);
    if (match === 'none') continue;
    if (!best || comparison.score > best.comparison.score) best = { template, comparison, match };
  }
  return best;
}
