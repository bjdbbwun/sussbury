// ---------------------------------------------------------------------------
// The words a lookalike puts next to a brand.
//
// A short alias is ambiguous on its own. "cih" is CIH Bank's name, and it is
// also the name of a Japanese catalogue company and part of a dozen other
// words. So a short alias only counts as impersonation when one of these words
// sits in the same host: cih-bank.com is a lookalike, cih.jp is a company.
//
// The list lives here so the engine and the Cloudflare worker read the same
// one. The worker is uploaded as a single script and cannot import this file,
// so it keeps a copy — and `tests/impersonation-words.test.ts` fails if the two
// copies ever differ. That is the same arrangement the worker's brand matching
// has, for the same reason: a second definition that nobody compares is how the
// engine and the worker start answering differently.
// ---------------------------------------------------------------------------

export const IMPERSONATION_WORDS: readonly string[] = [
  'bank', 'banque', 'banking', 'ebanking', 'pay', 'paiement', 'payment', 'cash', 'transfer',
  'virement', 'secure', 'securise', 'security', 'login', 'signin', 'connexion', 'connection',
  'connect', 'compte', 'account', 'verify', 'verification', 'verifie', 'auth', 'oauth',
  'client', 'espace', 'service', 'services', 'support', 'aide', 'help', 'center', 'centre',
  'online', 'app', 'mobile', 'maroc', 'morocco', 'officiel', 'official', 'info', 'alerte',
  'alert', 'update', 'mise', 'ajour', 'remboursement', 'refund', 'bonus', 'offre', 'promo',
  'sondage', 'enquete', 'survey', 'gift', 'cadeau', 'wallet', 'carte', 'card', 'rib', 'otp',
];

const LURE = new Set(IMPERSONATION_WORDS);

/** The words in a host, split the way a domain name is drawn. */
export function hostWords(host: string): string[] {
  return String(host ?? '')
    .toLowerCase()
    .split(/[^a-z0-9à-ÿ]+/i)
    .filter(Boolean);
}

/** The first lure word in the host, or null. */
export function lureWordIn(host: string): string | null {
  for (const word of hostWords(host)) {
    if (LURE.has(word)) return word;
  }
  return null;
}
