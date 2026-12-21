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
  violet: { id: 'violet', light: '#CFC3FF', cta: 'linear-gradient(135deg, #C0AEFF 0%, #7C5CFF 48%, #4B32C3 100%)', inkOnCta: '#0B0718', rgb: '124,92,255', shield: '#E7DFFF' },
  copper: { id: 'copper', light: '#EFC0A0', cta: 'linear-gradient(135deg, #F2C6A3 0%, #C97B4A 48%, #8A4A26 100%)', inkOnCta: '#1A0D06', rgb: '201,123,74', shield: '#FFDCC2' },
};

/** The palette a URL asks for; gold when it asks for nothing. */
export function accentFrom(search: string): Accent {
  const id = new URLSearchParams(search).get('accent');
  return (id && (ACCENTS as Record<string, Accent>)[id]) || ACCENTS.gold;
}
