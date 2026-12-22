// ---------------------------------------------------------------------------
// The family a domain belongs to, read from what the domain cannot hide.
//
// One lookalike is a lead. The ten names registered the same night, on the same
// certificate, behind the same nameservers, are a family, and finding one of
// them is finding the rest.
//
// Everything here comes from data we already collect: the RDAP or WHOIS record
// (registrar, creation date), DNS (addresses, nameservers), the certificate the
// host serves, and the page fingerprint. No service is bought and no key is
// used.
//
// The rule that keeps this honest is the one about shared things. A shared
// address is what a shared host is; a shared nameserver pair is what Cloudflare
// is; a common registrar is what the .ma registry is. Those are counted, and
// they are counted for little. What carries weight is the thing two unrelated
// sites cannot share: the same certificate, a certificate that names both, or
// the same page structure.
//
// And the graph never decides alone. It returns a finding with a severity the
// engine already understands and a list of the facts that made it, so the card
// can say which two domains were tied together and why. Nothing here can call a
// domain safe.
// ---------------------------------------------------------------------------

/** What we know about one domain, as the collector writes it. */
export interface DomainFacts {
  domain: string;
  /** The first IPv4 address, when the name resolves. */
  ip?: string | null;
  /** The nameservers, lowercased, as DNS answered. */
  nameservers?: string[];
  /** The registrar from RDAP or WHOIS, as written there. */
  registrar?: string | null;
  /** The registration date, ISO, when the record carries it. */
  createdAt?: string | null;
  certificate?: {
    /** The certificate's own fingerprint: two hosts serving it are one operator. */
    fingerprint?: string | null;
    /** Every name the certificate covers. */
    sans?: string[];
    issuer?: string | null;
    notBefore?: string | null;
  } | null;
  /** The template id from the page fingerprint, when one matched. */
  templateId?: string | null;
  /** The brand this name imitates, when the lookalike test found one. */
  lookalikeBrand?: string | null;
}

export type GraphFeature =
  | 'certificate'
  | 'certificateNames'
  | 'template'
  | 'nameservers'
  | 'registrar'
  | 'createdTogether'
  | 'sameIp'
  | 'sameSubnet'
  | 'lookalike';

export interface GraphReason {
  feature: GraphFeature;
  weight: number;
  /** The fact itself, so the card can show it rather than the name of a rule. */
  detail: string;
}

export type FamilyVerdict = 'same-family' | 'related' | 'none';

export interface GraphLink {
  a: string;
  b: string;
  score: number;
  verdict: FamilyVerdict;
  reasons: GraphReason[];
}

/**
 * What each shared fact is worth.
 *
 * The certificate is the one fact that is enough on its own, and it is weighted
 * to reach the threshold by itself: a certificate is issued to one entity, so
 * two hosts serving the same one are the same operator, whatever else differs.
 * Everything else has to agree with something: the highest of the rest is 30,
 * and the family threshold is 50.
 */
const WEIGHT = {
  certificate: 50,
  certificateNames: 30,
  template: 30,
  nameservers: 12,
  registrarRare: 15,
  registrarCommon: 3,
  createdTogether: 12,
  sameIp: 4,
  sameSubnet: 3,
  lookalike: 20,
} as const;

/**
 * Registrars that thousands of unrelated domains share.
 *
 * MTDS is the .ma registry itself, ITISSALAT AL-MAGHRIB is the national telco,
 * and the rest are the big international sellers. Two domains under one of these
 * have told us nothing, so the shared registrar is counted at three points
 * rather than fifteen.
 */
const COMMON_REGISTRARS = [
  'mtds',
  'itissalat al-maghrib',
  'godaddy',
  'namecheap',
  'cloudflare',
  'ovh',
  'tucows',
  'gandi',
  'hostinger',
  'ionos',
  'name.com',
  'networksolutions',
  'register.com',
  'enom',
  'public domain registry',
  'pdr ltd',
  'wild west domains',
  'alibaba',
  '1api',
  'mesh digital',
  'key-systems',
  'markmonitor',
  'csc corporate domains',
];

const STRONG_FEATURES = new Set<GraphFeature>(['certificate', 'certificateNames', 'template']);

export const FAMILY_SCORE = 50;
export const RELATED_SCORE = 25;

function normaliseDomain(value: string): string {
  return (value ?? '').trim().toLowerCase().replace(/^www\./, '').replace(/\.$/, '');
}

/** A registrar, as a comparable key: lowercase, no punctuation, no suffixes. */
function registrarKey(value: string | null | undefined): string {
  return (value ?? '')
    .toLowerCase()
    .replace(/\b(inc|llc|ltd|gmbh|s\.?a\.?r\.?l?|s\.?a\.?|corp|corporation|company|co)\b\.?/g, ' ')
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isCommonRegistrar(key: string): boolean {
  return COMMON_REGISTRARS.some((common) => key.includes(common));
}

/** The nameservers as a set of labels, so the domain they serve is removed. */
function nameserverLabels(nameservers: string[] | undefined, domain: string): string[] {
  return (nameservers ?? [])
    .map((ns) => ns.toLowerCase().replace(/\.$/, ''))
    .map((ns) => (ns.endsWith(`.${domain}`) ? ns.slice(0, -(domain.length + 1)) : ns))
    .map((ns) => ns.split('.').slice(0, 2).join('.'))
    .sort();
}

/** The first three octets of an IPv4 address, for a shared-subnet comparison. */
function subnet(ip: string | null | undefined): string | null {
  const match = (ip ?? '').match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.\d{1,3}$/);
  return match ? `${match[1]}.${match[2]}.${match[3]}` : null;
}

function daysBetween(a: string | null | undefined, b: string | null | undefined): number | null {
  if (!a || !b) return null;
  const first = Date.parse(a);
  const second = Date.parse(b);
  if (Number.isNaN(first) || Number.isNaN(second)) return null;
  return Math.abs(first - second) / 86_400_000;
}

/** True when one certificate names the other domain, or the other names it. */
function namesInCertificate(facts: DomainFacts, other: string): boolean {
  const sans = (facts.certificate?.sans ?? []).map((name) => name.toLowerCase());
  return sans.some((name) => {
    if (name.startsWith('*.')) return other.endsWith(name.slice(1));
    return name === other || name === `www.${other}`;
  });
}

/**
 * What two domains share, and what that is worth.
 *
 * Every feature is a measured fact with the detail written next to it, so the
 * sentence on the card can name the certificate, the registrar or the date
 * rather than saying "the graph found a link".
 */
export function linkDomains(a: DomainFacts, b: DomainFacts): GraphLink {
  const left = normaliseDomain(a.domain);
  const right = normaliseDomain(b.domain);
  const reasons: GraphReason[] = [];

  const fingerprintA = a.certificate?.fingerprint ?? null;
  const fingerprintB = b.certificate?.fingerprint ?? null;
  if (fingerprintA && fingerprintB && fingerprintA === fingerprintB) {
    reasons.push({ feature: 'certificate', weight: WEIGHT.certificate, detail: fingerprintA.slice(0, 23) });
  } else if (namesInCertificate(a, right) || namesInCertificate(b, left)) {
    // Two different certificates, each naming the other host: the same operator
    // renews both, or one wildcard covers both.
    reasons.push({ feature: 'certificateNames', weight: WEIGHT.certificateNames, detail: `${left} / ${right}` });
  }

  if (a.templateId && b.templateId && a.templateId === b.templateId) {
    reasons.push({ feature: 'template', weight: WEIGHT.template, detail: a.templateId });
  }

  const nsA = nameserverLabels(a.nameservers, left);
  const nsB = nameserverLabels(b.nameservers, right);
  if (nsA.length > 0 && nsB.length > 0 && nsA.join(',') === nsB.join(',')) {
    reasons.push({ feature: 'nameservers', weight: WEIGHT.nameservers, detail: nsA.join(', ') });
  }

  const registrarA = registrarKey(a.registrar);
  const registrarB = registrarKey(b.registrar);
  if (registrarA && registrarA === registrarB) {
    const common = isCommonRegistrar(registrarA);
    reasons.push({
      feature: 'registrar',
      weight: common ? WEIGHT.registrarCommon : WEIGHT.registrarRare,
      detail: a.registrar ?? registrarA,
    });
  }

  const gap = daysBetween(a.createdAt, b.createdAt);
  if (gap !== null && gap <= 7) {
    reasons.push({ feature: 'createdTogether', weight: WEIGHT.createdTogether, detail: `${Math.round(gap)}d` });
  }

  if (a.ip && b.ip && a.ip === b.ip) {
    reasons.push({ feature: 'sameIp', weight: WEIGHT.sameIp, detail: a.ip });
  } else {
    const subnetA = subnet(a.ip);
    const subnetB = subnet(b.ip);
    if (subnetA && subnetA === subnetB) {
      reasons.push({ feature: 'sameSubnet', weight: WEIGHT.sameSubnet, detail: `${subnetA}.0/24` });
    }
  }

  if (a.lookalikeBrand && a.lookalikeBrand === b.lookalikeBrand) {
    reasons.push({ feature: 'lookalike', weight: WEIGHT.lookalike, detail: a.lookalikeBrand });
  }

  const score = Math.min(100, reasons.reduce((total, reason) => total + reason.weight, 0));
  const strong = reasons.some((reason) => STRONG_FEATURES.has(reason.feature));
  const verdict: FamilyVerdict =
    score >= FAMILY_SCORE && strong ? 'same-family' : score >= RELATED_SCORE ? 'related' : 'none';

  return { a: left, b: right, score, verdict, reasons };
}

/**
 * The family of one domain, from the facts of many.
 *
 * The seed is usually the domain that was confirmed: a reported lookalike, or a
 * page that matched a brand's template. Everything that reaches "related" or
 * better comes back, strongest first, with the facts that tied it.
 */
export function findFamily(seed: DomainFacts, candidates: DomainFacts[]): GraphLink[] {
  return candidates
    .filter((candidate) => normaliseDomain(candidate.domain) !== normaliseDomain(seed.domain))
    .map((candidate) => linkDomains(seed, candidate))
    .filter((link) => link.verdict !== 'none')
    .sort((left, right) => right.score - left.score);
}

/**
 * What the graph may say to the engine.
 *
 * A family link is a high finding and a related link is a medium one. Neither is
 * ever "proof", and neither is ever raised on a link whose only shared facts are
 * the ones thousands of unrelated domains share: those land below "related" and
 * produce nothing at all.
 */
export function familySignal(link: GraphLink | null): { code: string; severity: 'high' | 'medium'; params: Record<string, string | number> } | null {
  if (!link || link.verdict === 'none') return null;
  const why = link.reasons.map((reason) => reason.feature).join(', ');
  return {
    code: link.verdict === 'same-family' ? 'GRAPH_SHARED_FAMILY' : 'GRAPH_RELATED_DOMAIN',
    severity: link.verdict === 'same-family' ? 'high' : 'medium',
    params: { seed: link.a, domain: link.b, score: link.score, why },
  };
}
