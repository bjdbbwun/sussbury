/* The front door's palette, on its own so a screen that only needs the
   colours does not pull the auth client in with them. shared.tsx re-exports
   these, so every existing import keeps working. */

export const INK = '#F4F7FB';
export const MUTED = '#8A98AC';
export const FAINT = '#5C6A7E';
export const GOLD = '#3DDC97';
export const GOLD_LIGHT = '#7BF0C4';
// The main action, in the app's green: the same act wears the same colour on
// every screen, and the blue stays for the mark and for what cannot be pressed.
export const CTA = 'linear-gradient(135deg, #7BF0C4 0%, #3DDC97 46%, #17A473 100%)';
