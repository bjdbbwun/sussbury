// The accent a sign-in screen is drawn in.
//
// Gold reads as premium to some and as a cliché to others, so the accent is a
// palette and not a constant. Only the accent moves: the layout, the fields, the
// halo and the rings are the same drawing in every palette.
//
// Green, amber and crimson are reserved for the verdict (safe, suspicious,
// dangerous) and never appear here, in any shade close to them.

export type AccentId = 'gold' | 'platinum' | 'violet' | 'copper';

export interface Accent {
  id: AccentId;
  /** The light end: links, the shield's stroke. */
  light: string;
  /** The action: one gradient, never a flat fill. */
  cta: string;
  /** What sits on the action. */
  inkOnCta: string;
  /** The accent as "r,g,b", so a glow can take any alpha. */
  rgb: string;
  /** The shield itself. */
  shield: string;
}

export const ACCENTS: Record<AccentId, Accent> = {
  gold: { id: 'gold', light: '#F3DFA0', cta: 'linear-gradient(135deg, #F7E38C 0%, #D4AF37 46%, #9A7420 100%)', inkOnCta: '#0A0F18', rgb: '212,175,55', shield: '#FFE9A8' },
  platinum: { id: 'platinum', light: '#EAF0F6', cta: 'linear-gradient(135deg, #FFFFFF 0%, #DCE3EA 42%, #8F9CAB 100%)', inkOnCta: '#0A0F18', rgb: '214,224,236', shield: '#FFFFFF' },
};

/** The palette a URL asks for; gold when it asks for nothing. */
export function accentFrom(search: string): Accent {
  const id = new URLSearchParams(search).get('accent');
  return (id && (ACCENTS as Record<string, Accent>)[id]) || ACCENTS.gold;
}
