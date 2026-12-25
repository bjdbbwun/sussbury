// Locking the front door after repeated wrong passwords.
//
// Sign-in happens in the browser, straight against the auth provider, so nothing
// in this app could see a wrong password, let alone count it. A password could be
// guessed at whatever rate the network allowed. The route in app.ts puts the
// attempt behind the server, and this file is the rule it applies: how many
// failures in how long, per account and per address, before the door is held shut
// for a while.
//
// The counts come from the database's own rate limiter (rate_limit_hit), so they
// are shared by every instance and survive a restart.

/** How long a window lasts, in minutes. */
export const LOGIN_WINDOW_MINUTES = 15;
/** Failures for one address before it is held. A person who mistyped has room. */
export const LOGIN_LIMIT_PER_EMAIL = 5;
/** Failures from one address (the network), which catches one attacker over many accounts. */
export const LOGIN_LIMIT_PER_IP = 25;

export interface LoginAttempts {
  email: number;
  ip: number;
}

/** Whether this attempt must be refused before it is tried. */
export function loginLocked(attempts: LoginAttempts): boolean {
  return attempts.email >= LOGIN_LIMIT_PER_EMAIL || attempts.ip >= LOGIN_LIMIT_PER_IP;
}

/** How long the person waits, in minutes: the window, since the counts reset with it. */
export const LOGIN_RETRY_MINUTES = LOGIN_WINDOW_MINUTES;
