// The numbers behind the motion, in one place.
//
// The CSS in styles/motion.css owns the look; this file owns the timing rules
// and the one animation that needs a frame loop (the score counting up). Both
// read the same constants, so a change is one edit.

import { useEffect, useRef, useState } from 'react';

/** The window the rules allow for a card entering. */
export const ENTER_MIN_MS = 150;
export const ENTER_MAX_MS = 250;
/** Each card waits this long after the one before it. */
export const ENTER_STAGGER_MS = 40;
/** How long the score takes to count up. */
export const COUNT_UP_MS = 700;

/** The inline style for the nth card in a list. */
export function staggerStyle(index: number): Record<string, string | number> {
  const safe = Number.isFinite(index) && index > 0 ? Math.floor(index) : 0;
  return { animationDelay: `${safe * ENTER_STAGGER_MS}ms`, '--i': safe };
}

/** Whether the person asked their phone for less motion. */
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

/**
 * A number that counts up to its result once.
 *
 * One requestAnimationFrame loop, not a timer per digit, and no work at all when
 * the person asked for less motion: they get the final number immediately.
 */
export function useCountUp(target: number, durationMs = COUNT_UP_MS): number {
  const [value, setValue] = useState(() => (prefersReducedMotion() ? target : 0));
  const frame = useRef<number | null>(null);

  useEffect(() => {
    const goal = Number.isFinite(target) ? Math.max(0, target) : 0;
    if (prefersReducedMotion() || durationMs <= 0) {
      setValue(goal);
      return;
    }
    const start = performance.now();
    const from = 0;
    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs);
      // The same curve the CSS uses, so the count and the ring arrive together.
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(from + (goal - from) * eased));
      if (progress < 1) frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
    return () => {
      if (frame.current !== null) cancelAnimationFrame(frame.current);
    };
  }, [target, durationMs]);

  return value;
}
