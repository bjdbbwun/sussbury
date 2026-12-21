// The accent the sign-in screen is drawn in.
//
// One accent, light blue: gold read as a cliché, and the three alternatives
// that were tried (platinum, violet, copper) are gone with the ?accent= switch
// that showed them. The layout, the fields, the halo and the rings are one
// drawing; only these few values carry the colour.
//
// Green, amber and crimson are reserved for the verdict (safe, suspicious,
// dangerous) and never appear here.

export interface Accent {
  /** The light end: links, the shield's stroke. */
  light: string;
  /** The action: one gradient, never a flat fill. */
  cta: string;
  /** What sits on the action. Dark, so the label keeps its contrast. */
  inkOnCta: string;
  /** The accent as "r,g,b", so a glow can take any alpha. */
  rgb: string;
  /** The shield itself. */
  shield: string;
}

export const ACCENT: Accent = {
  light: '#CFE9FF',
  cta: 'linear-gradient(135deg, #BFE4FF 0%, #6FB6F7 48%, #2F6FBF 100%)',
  inkOnCta: '#061422',
  rgb: '126,196,255',
  shield: '#EAF6FF',
};
