// The relationship graph, from one number outward.
//
// A new number is not a new actor. Scam operations rotate numbers inside one
// operation: the same template, the same sending window, the same host behind
// the link. So a number is described by the company it keeps - its template,
// its window, its host - and a number with no reports at all can be placed in a
// known network by those three alone.
//
// This module builds the description and compares it. It decides nothing: the
// caller decides what to say.

/** Two messages sent within this window belong to one campaign. */
export const CAMPAIGN_WINDOW_HOURS = 72;

export interface NumberObservation {
  /** The number in E.164, as the check stored it. */
  number: string;
  /** The template fingerprint of the message it sent. */
  template: string;
  /** Host behind the link, registrable part only, when there was a link. */
  host?: string | null;
  /** When the message was seen, ISO. */
  at: string;
}

export interface NumberNetwork {
  template: string;
  windowStart: string;
  numbers: string[];
  hosts: string[];
}

/** Within the campaign window of each other, whichever side of a bucket edge they fall. */
function withinWindow(left: string, right: string): boolean {
  const a = Date.parse(left);
  const b = Date.parse(right);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return false;
  return Math.abs(a - b) <= CAMPAIGN_WINDOW_HOURS * 60 * 60 * 1000;
}

function hostOf(value: string | null | undefined): string | null {
  if (!value) return null;
  const host = value.trim().toLowerCase().replace(/^https?:\/\//, '').split('/')[0];
  if (!host) return null;
  const parts = host.split('.');
  return parts.length <= 2 ? host : parts.slice(-2).join('.');
}

/**
 * Group observations into networks.
 *
 * Two observations join when they share a template and fall in the same window,
 * or when they share a template and a host - a host is stronger evidence than
 * time, so it bridges windows.
 */
export function buildNetworks(observations: NumberObservation[]): NumberNetwork[] {
  const networks: NumberNetwork[] = [];
  for (const observation of observations) {
    if (!observation.template) continue;
    const host = hostOf(observation.host);
    const target = networks.find((network) =>
      network.template === observation.template
      && (withinWindow(network.windowStart, observation.at) || (host !== null && network.hosts.includes(host))),
    );
    if (!target) {
      networks.push({
        template: observation.template,
        windowStart: observation.at,
        numbers: [observation.number],
        hosts: host ? [host] : [],
      });
      continue;
    }
    if (!target.numbers.includes(observation.number)) target.numbers.push(observation.number);
    if (host && !target.hosts.includes(host)) target.hosts.push(host);
    if (Date.parse(observation.at) < Date.parse(target.windowStart)) target.windowStart = observation.at;
  }
  return networks.filter((network) => network.numbers.length > 1);
}

/** The network a single number belongs to, if any. */
export function networkForNumber(number: string, observations: NumberObservation[]): NumberNetwork | null {
  const networks = buildNetworks(observations);
  return networks.find((network) => network.numbers.includes(number)) ?? null;
}
