// Per-IP rate limiting that is real on a serverless host.
//
// A counter kept in process memory gives every instance its own ceiling, and
// Vercel runs as many instances as it likes: 120 requests a minute becomes 120
// per instance, and an attacker who lands on a fresh one gets a fresh counter.
// So the count lives in Postgres, in one upsert on a two-column key, and the
// decision is made from what comes back.
//
// Two things sit around that:
//   - a cheap gate in front of the shared counter, so an abusive caller cannot
//     make us write to the database on every request. It is set well above the
//     limit (three times), so a burst the shared counter would allow is never
//     refused here.
//   - the in-process count as a fallback when the database will not answer at
//     all. A counter is a guard, not the product: refusing every request because
//     the guard is down would be worse than the traffic it was guarding against.

export interface RateLimiterOptions {
  windowMs: number;
  max: number;
  keyPrefix: string;
  /** Counts one hit and returns the new total for this bucket and window. */
  rpc: (bucket: string, windowStartIso: string) => Promise<number | null>;
  /** Injected in tests. */
  now?: () => number;
}

interface MinimalRequest {
  headers: Record<string, string | string[] | undefined>;
  socket?: { remoteAddress?: string };
}

interface MinimalResponse {
  setHeader: (name: string, value: string) => void;
  status: (code: number) => { json: (body: unknown) => void };
}

type Next = () => void;

export const TOO_MANY = "Too many requests. Try again in a minute.";

/**
 * The caller's address, as the edge saw it.
 *
 * Vercel writes x-real-ip from the connection it accepted, so the caller cannot
 * choose it. X-Forwarded-For is a list the caller can start themselves, so it is
 * only the fallback, and then the left-most entry: the client as the edge saw
 * it. The right-most entry is the platform hop, and keying on it would put every
 * caller in one bucket.
 */
export function clientIp(req: MinimalRequest): string {
  const realIp = String(req.headers["x-real-ip"] ?? "").trim();
  if (realIp) return realIp;
  const forwarded = req.headers["x-forwarded-for"];
  const chain = (Array.isArray(forwarded) ? forwarded.join(",") : forwarded ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  return chain[0] || req.socket?.remoteAddress || "unknown";
}

export function createRateLimiter({ windowMs, max, keyPrefix, rpc, now = Date.now }: RateLimiterOptions) {
  const local = new Map<string, { count: number; resetTime: number }>();
  const preGate = max * 3;

  return async function rateLimit(req: MinimalRequest, res: MinimalResponse, next: Next) {
    const ip = clientIp(req);
    const at = now();
    const windowStart = new Date(Math.floor(at / windowMs) * windowMs);
    const key = `${keyPrefix}:${ip}`;

    // Every request is counted here as well, because this is both the pre-gate
    // and the fallback.
    const entry = local.get(key);
    if (!entry || entry.resetTime <= at) local.set(key, { count: 1, resetTime: at + windowMs });
    else entry.count += 1;
    const localCount = local.get(key)!.count;

    if (local.size > 5000) {
      for (const [entryKey, value] of local) if (value.resetTime <= at) local.delete(entryKey);
    }

    if (localCount > preGate) {
      // Over three times the limit from one address in one window: answer
      // without touching the database.
      res.setHeader("Retry-After", String(Math.ceil(windowMs / 1000)));
      return res.status(429).json({ success: false, message: TOO_MANY });
    }

    let count: number | null = null;
    try {
      count = await rpc(key, windowStart.toISOString());
    } catch {
      count = null;
    }

    if (count === null) count = localCount;

    if (count > max) {
      res.setHeader("Retry-After", String(Math.ceil(windowMs / 1000)));
      return res.status(429).json({ success: false, message: TOO_MANY });
    }

    next();
  };
}
