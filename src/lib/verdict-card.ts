// What the card is allowed to say, given the verdict and who decided it.
//
// Green with the word "سالم" is a promise: something checked the message and
// cleared it. Only a rule can make that promise. When the model is the only
// reason nothing was found, the card keeps the calm treatment but says what was
// actually established: no known sign of danger. The model's own confidence is
// not evidence, so it never unlocks the stronger word.
//
// This lives outside App.tsx so the rule can be tested without rendering.

export type CardTone = 'safe' | 'suspicious' | 'dangerous' | 'unknown';

/** Which word the chip shows. Each key has copy in all six languages. */
export type CardLabel =
  | 'verified'
  | 'nothingFound'
  | 'suspicious'
  | 'dangerous'
  | 'unknown'
  | 'unsure'
  | 'nothingSuspicious';

export interface CardState {
  tone: CardTone;
  label: CardLabel;
  /** True only for a verdict that something actually cleared. */
  green: boolean;
}

export interface CardInput {
  verdict: string;
  /** 'model' when the rules were undecided and the model's answer carried it. */
  basis?: 'rules' | 'model' | null;
  /** What the model layer did, from the response. */
  aiStatus?: 'decided' | 'undecided' | 'unavailable' | 'capped' | 'skipped' | null;
  kind?: 'url' | 'wallet' | 'message' | 'file' | 'image' | 'phone';
  /** True only when the engine proved the domain belongs to the name it carries. */
  verified?: boolean;
}

/**
 * The one place the card's word is chosen.
 *
 * - dangerous and suspicious come from the verdict, whoever decided.
 * - safe with basis 'rules' is the green card with "سالم".
 * - safe with basis 'model' keeps the green treatment but says "no known sign",
 *   because the only evidence is a model's opinion.
 * - anything unconfirmed is neutral, and never green, whatever the model said.
 */
export function cardStateFor(input: CardInput): CardState {
  switch (input.verdict) {
    case 'dangerous':
      return { tone: 'dangerous', label: 'dangerous', green: false };
    case 'suspicious':
      return { tone: 'suspicious', label: 'suspicious', green: false };
    case 'safe':
      // Four states, four meanings, and the green one is the narrowest:
      //   danger      - a rule found something that decides it
      //   suspicious  - a strong signal, short of proof
      //   no evidence - the rules read it and found nothing either way
      //   verified    - the domain is proven to belong to the name it carries
      // A quiet scan is "we found no evidence", which is a fact about our
      // search, not about the site. Green is kept for the one claim we can
      // actually prove, so that when it appears it means something.
      return input.verified
        ? { tone: 'safe', label: 'verified', green: true }
        : { tone: 'unknown', label: 'nothingFound', green: false };
    default: {
      // Two different facts, two different sentences. A message the engine
      // actually read, and found nothing in, says so. A message the engine
      // could not read keeps the honest "could not confirm", because we did not
      // look and must not imply we did.
      const ran = input.aiStatus === 'decided' || input.aiStatus === 'undecided';
      return {
        tone: 'unknown',
        label: input.kind === 'message' ? (ran ? 'nothingSuspicious' : 'unsure') : 'unknown',
        green: false,
      };
    }
  }
}

/** True when the scan carries the engine's ownership proof for the domain. */
export function isVerifiedDomain(signals: { code: string }[] | undefined | null): boolean {
  return Array.isArray(signals) && signals.some((signal) => signal.code === 'VERIFIED_DOMAIN');
}

/** The same question for a stored row, where only the code text survives. */
export function isVerifiedExplanation(text: string | null | undefined): boolean {
  return typeof text === 'string' && text.includes('VERIFIED_DOMAIN');
}

/**
 * The server's verdict, mapped honestly.
 *
 * The message path used to coerce anything it did not recognise to "safe",
 * which turned an unconfirmed message into the green word. Only the three
 * answers the rules or the model can actually stand behind pass through;
 * everything else, including a missing field, is unconfirmed.
 */
export function verdictFromScan(value: unknown): 'safe' | 'suspicious' | 'dangerous' | 'unknown' {
  return value === 'safe' || value === 'suspicious' || value === 'dangerous' ? value : 'unknown';
}
