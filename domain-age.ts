// Registration age when RDAP has nothing to say.
//
// .ma is the case that matters here: IANA registers no RDAP service for it, so
// every Moroccan domain came back DOMAIN_AGE_UNKNOWN. The registry does run a
// WHOIS service on port 43, and it answers with a real "Creation Date".
//
// The same is true, less often, elsewhere: a registry's RDAP endpoint goes down
// or refuses the query while its WHOIS answers normally, and a domain whose age
// we could have known came back unknown. An unknown age is not a neutral fact -
// it silences the young-domain signal on exactly the domains that matter - so
// every TLD the project has actually seen has a WHOIS server here, and a TLD
// that is not listed is asked of IANA, which names the registry's own server.
//
// Certificate transparency was tried first and rejected: crt.sh answered for
// two of four .ma domains, took up to thirty seconds on the one with 237
// certificates, then returned empty responses for the next five. A first
// certificate is also not a registration date, so it would have been a proxy
// presented as a fact. The certificate is used only as what it is: a lower
// bound, read in app.ts, which can rule a domain out of being new and can never
// rule one in.

import { connect } from "node:net";

/**
 * WHOIS servers, for the TLDs the project has actually seen.
 *
 * .ma first, because it publishes no RDAP at all. The rest are here because a
 * registry that answers RDAP today can stop answering tomorrow, and the answer
 * to "how old is this domain" must not depend on one protocol working.
 */
const WHOIS_SERVERS: Record<string, string> = {
  ma: "whois.registre.ma",
  com: "whois.verisign-grs.com",
  net: "whois.verisign-grs.com",
  org: "whois.pir.org",
  info: "whois.nic.info",
  shop: "whois.nic.shop",
  digital: "whois.nic.digital",
  xyz: "whois.nic.xyz",
  top: "whois.nic.top",
  site: "whois.nic.site",
  online: "whois.nic.online",
  live: "whois.nic.live",
  club: "whois.nic.club",
  space: "whois.nic.space",
  store: "whois.nic.store",
  io: "whois.nic.io",
  co: "whois.nic.co",
  app: "whois.nic.google",
  dev: "whois.nic.google",
  cn: "whois.cnnic.cn",
  fr: "whois.nic.fr",
  de: "whois.denic.de",
  es: "whois.nic.es",
  nl: "whois.domain-registry.nl",
  be: "whois.dns.be",
  uk: "whois.nic.uk",
  ly: "whois.nic.ly",
  me: "whois.nic.me",
  gl: "whois.nic.gl",
};

/** IANA names the registry's own WHOIS server for any TLD. */
const IANA_WHOIS = "whois.iana.org";

/** Answers from IANA, kept for the life of the process: a TLD's server rarely moves. */
const referralCache = new Map<string, string | null>();

/**
 * The WHOIS server for a TLD, or null when neither the table nor IANA names one.
 *
 * IANA's answer is read for `whois:` and `refer:`; an empty field means the
 * registry publishes no WHOIS service, which is a real answer and is cached as
 * such so the next scan of that TLD does not ask again.
 */
export async function whoisServerFor(tld: string, timeoutMs = WHOIS_TIMEOUT_MS): Promise<string | null> {
  const key = (tld ?? "").toLowerCase().replace(/^\./, "");
  if (!key) return null;
  const known = WHOIS_SERVERS[key];
  if (known) return known;
  if (referralCache.has(key)) return referralCache.get(key) ?? null;

  const text = await whoisQuery(IANA_WHOIS, key, timeoutMs);
  const match = text?.match(/^\s*(?:whois|refer)\s*:\s*(\S+)/im);
  const server = match?.[1] ? match[1].trim() : null;
  referralCache.set(key, server);
  return server;
}

const WHOIS_TIMEOUT_MS = 6000;
const EARLIEST_PLAUSIBLE = Date.parse("1990-01-01T00:00:00Z");

/**
 * Pulls the registration date out of a WHOIS response. Registries disagree on
 * the label, so the common spellings are all accepted, and a line that does not
 * parse as a plausible date is ignored rather than guessed at.
 */
export function parseWhoisCreationDate(text: string): string | null {
  if (!text) return null;
  const patterns = [
    /^\s*creation date\s*:\s*(\S+)/im,
    /^\s*created(?: on)?\s*:\s*(\S+)/im,
    /^\s*registered(?: on)?\s*:\s*(\S+)/im,
    /^\s*domain registration date\s*:\s*(\S+)/im,
  ];
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (!match?.[1]) continue;
    const parsed = new Date(match[1]);
    if (Number.isNaN(parsed.getTime())) continue;
    if (parsed.getTime() < EARLIEST_PLAUSIBLE) continue;
    if (parsed.getTime() > Date.now()) continue;
    return parsed.toISOString();
  }
  return null;
}

/** Raw WHOIS text from one server, or null when it does not answer. */
export function whoisQuery(domain: string, server: string, timeoutMs = WHOIS_TIMEOUT_MS): Promise<string | null> {
  if (!server) return Promise.resolve(null);

  return new Promise((resolve) => {
    let data = "";
    let settled = false;
    const socket = connect({ host: server, port: 43 });
    const finish = (value: string | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      socket.destroy();
      resolve(value);
    };
    const timer = setTimeout(() => finish(null), timeoutMs);

    socket.setEncoding("utf8");
    socket.on("connect", () => socket.write(`${domain}\r\n`));
    socket.on("data", (chunk: string) => {
      data += chunk;
    });
    socket.on("end", () => finish(data || null));
    socket.on("close", () => finish(data || null));
    socket.on("error", () => finish(null));
  });
}

/** Registration date from WHOIS, for any TLD whose registry runs a server. */
export async function whoisCreationDate(domain: string, timeoutMs = WHOIS_TIMEOUT_MS): Promise<string | null> {
  const tld = domain.split(".").pop()?.toLowerCase() ?? "";
  const server = await whoisServerFor(tld, timeoutMs);
  if (!server) return null;
  const text = await whoisQuery(domain, server, timeoutMs);
  return text ? parseWhoisCreationDate(text) : null;
}
