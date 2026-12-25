// The accent the sign-in screen is drawn in.
//
// One accent, the app's green: the main action looks the same on every screen,
// so a person does not learn two colours for the same act. The layout, the
// fields, the halo and the rings are one drawing; only these few values carry
// the colour.
//
// There is no blue here: the mark and the action are the same green. Amber and
// crimson stay for the verdict and never appear here.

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
  light: '#C6F7E2',
  cta: 'linear-gradient(135deg, #7BF0C4 0%, #3DDC97 48%, #17A473 100%)',
  inkOnCta: '#04140D',
  rgb: '61,220,151',
  shield: '#C6F7E2',
};
